-- Owner/admin business report: read-only aggregates over frozen appointment
-- snapshots, attendance observations and working schedules. Returns no
-- customer, contact, note or reason data and writes nothing.

-- Minutes a professional is scheduled to work on a local date, with the same
-- precedence the booking rules use: closed exception, own exception, business
-- exception, then the live weekly plan; minus active time blocks.
create function app.staff_available_minutes(
  p_business_id uuid, p_staff_id uuid, p_date date, p_zone text
) returns integer language plpgsql stable set search_path = '' as $$
declare
  v_global public.schedule_exceptions; v_own public.schedule_exceptions;
  v_intervals jsonb; v_open tstzmultirange; v_blocks tstzmultirange;
begin
  select * into v_global from public.schedule_exceptions
    where business_id = p_business_id and staff_member_id is null
      and local_date = p_date and deleted_at is null;
  select * into v_own from public.schedule_exceptions
    where business_id = p_business_id and staff_member_id = p_staff_id
      and local_date = p_date and deleted_at is null;
  if v_global.kind = 'closed' or v_own.kind = 'closed' then return 0;
  elsif v_own.id is not null then v_intervals := v_own.intervals;
  elsif v_global.id is not null then v_intervals := v_global.intervals;
  else
    select coalesce(jsonb_agg(jsonb_build_object('start_minute', h.start_minute,
        'end_minute', h.end_minute)), '[]') into v_intervals
      from public.working_hours h
      where h.business_id = p_business_id and h.weekday = extract(isodow from p_date)
        and h.plan_id = (select p.id from public.staff_working_plans p
          where p.business_id = p_business_id and p.staff_member_id = p_staff_id
            and p.superseded_at is null and p.effective_from <= p_date
          order by p.effective_from desc limit 1);
  end if;
  -- Direct local-time conversion: exact outside daylight-saving transitions.
  select coalesce(range_agg(tstzrange(
      (p_date::timestamp + make_interval(mins => (i->>'start_minute')::integer)) at time zone p_zone,
      (p_date::timestamp + make_interval(mins => (i->>'end_minute')::integer)) at time zone p_zone)),
    '{}'::tstzmultirange) into v_open
    from jsonb_array_elements(v_intervals) i
    where (i->>'start_minute')::integer < (i->>'end_minute')::integer;
  if isempty(v_open) then return 0; end if;
  select coalesce(range_agg(tstzrange(b.starts_at, b.ends_at)), '{}'::tstzmultirange) into v_blocks
    from public.time_blocks b
    where b.business_id = p_business_id and b.deleted_at is null
      and (b.staff_member_id is null or b.staff_member_id = p_staff_id)
      and b.starts_at < upper(v_open) and b.ends_at > lower(v_open);
  v_open := v_open - v_blocks;
  return coalesce((select sum(extract(epoch from upper(r) - lower(r)))::bigint / 60
    from unnest(v_open) r), 0)::integer;
end; $$;

create function api.business_report(
  p_business_id uuid, p_from text default null, p_days integer default 7
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_zone text; v_from date; v_start timestamptz; v_end timestamptz;
begin
  perform app.require_member(p_business_id, true);
  if p_days is null or p_days not between 1 and 31 then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  select b.timezone into v_zone from public.businesses b where b.id = p_business_id;
  v_from := case when p_from is null then (clock_timestamp() at time zone v_zone)::date
    else app.schedule_date(p_from) end;
  v_start := v_from::timestamp at time zone v_zone;
  v_end := (v_from + p_days)::timestamp at time zone v_zone;
  return (
    with dates as (
      select (v_from + n)::date as day from generate_series(0, p_days - 1) n
    ), appts as materialized (
      select a.id, a.staff_member_id, a.service_id, a.service_name_snapshot as service_name,
        a.status, a.price_cents_snapshot as price, a.duration_minutes_snapshot as minutes,
        (a.starts_at at time zone v_zone)::date as day,
        coalesce(t.status, 'unmarked') as attendance,
        a.status = 'confirmed' and coalesce(t.status, 'unmarked') <> 'absent' as billable,
        exists(select 1 from public.appointment_events e where e.business_id = a.business_id
          and e.appointment_id = a.id and e.event_type = 'created' and e.actor_type = 'public') as online
      from public.appointments a
      left join app.appointment_attendance t
        on t.business_id = a.business_id and t.appointment_id = a.id
          and t.scheduled_start_at = a.starts_at
      where a.business_id = p_business_id and a.starts_at >= v_start and a.starts_at < v_end
    ), staff as materialized (
      select s.id, s.display_name, s.sort_order from public.staff_members s
      where s.business_id = p_business_id and (
        (s.active and s.deleted_at is null)
        or exists(select 1 from appts r where r.staff_member_id = s.id))
    ), capacity as materialized (
      select s.id, sum(app.staff_available_minutes(p_business_id, s.id, d.day, v_zone))::integer as available
      from staff s cross join dates d group by s.id
    )
    select jsonb_build_object(
      'timezone', v_zone, 'from', v_from, 'days', p_days, 'currency', 'ARS',
      'now', clock_timestamp(),
      'totals', (select jsonb_build_object(
        'confirmed', count(*) filter (where status = 'confirmed'),
        'cancelled', count(*) filter (where status = 'cancelled'),
        'completed', count(*) filter (where status = 'confirmed' and attendance = 'completed'),
        'absent', count(*) filter (where status = 'confirmed' and attendance = 'absent'),
        'online', count(*) filter (where status = 'confirmed' and online),
        'estimated_cents', coalesce(sum(price) filter (where billable), 0),
        'completed_cents', coalesce(sum(price) filter (where status = 'confirmed' and attendance = 'completed'), 0),
        'absent_cents', coalesce(sum(price) filter (where status = 'confirmed' and attendance = 'absent'), 0),
        'booked_minutes', coalesce(sum(minutes) filter (where status = 'confirmed'), 0),
        'available_minutes', (select coalesce(sum(available), 0) from capacity)) from appts),
      'by_day', (select jsonb_agg(jsonb_build_object(
          'date', d.day,
          'confirmed', (select count(*) from appts r where r.day = d.day and r.status = 'confirmed'),
          'cancelled', (select count(*) from appts r where r.day = d.day and r.status = 'cancelled'),
          'estimated_cents', (select coalesce(sum(r.price), 0) from appts r where r.day = d.day and r.billable))
        order by d.day) from dates d),
      'by_staff', coalesce((select jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.display_name,
          'confirmed', (select count(*) from appts r where r.staff_member_id = s.id and r.status = 'confirmed'),
          'completed', (select count(*) from appts r where r.staff_member_id = s.id and r.status = 'confirmed' and r.attendance = 'completed'),
          'absent', (select count(*) from appts r where r.staff_member_id = s.id and r.status = 'confirmed' and r.attendance = 'absent'),
          'estimated_cents', (select coalesce(sum(r.price), 0) from appts r where r.staff_member_id = s.id and r.billable),
          'booked_minutes', (select coalesce(sum(r.minutes), 0) from appts r where r.staff_member_id = s.id and r.status = 'confirmed'),
          'available_minutes', c.available)
        order by s.sort_order, s.display_name, s.id)
        from staff s join capacity c on c.id = s.id), '[]'),
      'by_service', coalesce((select jsonb_agg(x order by (x->>'confirmed')::integer desc, x->>'name')
        from (select jsonb_build_object('name', min(r.service_name),
            'confirmed', count(*), 'estimated_cents', coalesce(sum(r.price) filter (where r.billable), 0)) x
          from appts r where r.status = 'confirmed' group by r.service_id) q), '[]')
    )
  );
end; $$;

revoke all on function app.staff_available_minutes(uuid, uuid, date, text),
  api.business_report(uuid, text, integer)
  from public, anon, authenticated, app_server, service_role;
grant execute on function api.business_report(uuid, text, integer) to authenticated;
