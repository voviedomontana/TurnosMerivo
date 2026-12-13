-- Owner/admin customer history: read-only view of one customer's appointments
-- with frozen service/price snapshots and attendance, plus a summary. Same
-- authorization as the customer record; returns no reasons, review texts or
-- data of other customers. Archived customers keep their history.

create function api.customer_history(
  p_business_id uuid, p_customer_id uuid, p_limit integer default 20,
  p_before timestamptz default null, p_before_id uuid default null
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_zone text; v_now timestamptz := clock_timestamp();
begin
  perform app.require_member(p_business_id, true);
  if p_customer_id is null or p_limit is null or p_limit not between 1 and 100
    or (p_before is null) <> (p_before_id is null)
    or (p_before is not null and not isfinite(p_before)) then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  if not exists (select 1 from public.customers c
      where c.business_id = p_business_id and c.id = p_customer_id) then
    raise exception 'NOT_FOUND' using errcode = 'PT404';
  end if;
  select b.timezone into v_zone from public.businesses b where b.id = p_business_id;
  return (
    with history as materialized (
      select a.id, a.starts_at, a.status, a.service_id, a.service_name_snapshot as service_name,
        a.staff_member_id, s.display_name as staff_name, a.price_cents_snapshot as price_cents,
        -- An observation recorded for a previous time no longer applies.
        coalesce(case when t.scheduled_start_at = a.starts_at then t.status end, 'unmarked') as attendance
      from public.appointments a
      join public.staff_members s on s.business_id = a.business_id and s.id = a.staff_member_id
      left join app.appointment_attendance t on t.business_id = a.business_id and t.appointment_id = a.id
      where a.business_id = p_business_id and a.customer_id = p_customer_id
    ), visits as (
      select * from history where status = 'confirmed' and starts_at <= v_now
        and attendance <> 'absent'
    ), page as materialized (
      select * from history
      where p_before is null or (starts_at, id) < (p_before, p_before_id)
      order by starts_at desc, id desc limit p_limit + 1
    ), shown as (select * from page order by starts_at desc, id desc limit p_limit)
    select jsonb_build_object(
      'timezone', v_zone, 'now', v_now,
      'summary', jsonb_build_object(
        'visits', (select count(*) from visits),
        'attended', (select count(*) from visits where attendance in ('arrived', 'in_service', 'completed')),
        'absent', (select count(*) from history where status = 'confirmed' and attendance = 'absent'),
        'cancelled', (select count(*) from history where status = 'cancelled'),
        'spent_cents', (select coalesce(sum(price_cents), 0) from visits),
        'first_visit_at', (select min(starts_at) from visits),
        'last_visit_at', (select max(starts_at) from visits),
        'next', (select jsonb_build_object('id', h.id, 'starts_at', h.starts_at,
            'service_name', h.service_name, 'staff_name', h.staff_name)
          from history h where h.status = 'confirmed' and h.starts_at > v_now
          order by h.starts_at, h.id limit 1),
        'top_service', (select v.service_name from visits v group by v.service_id, v.service_name
          order by count(*) desc, max(v.starts_at) desc limit 1),
        'top_staff', (select v.staff_name from visits v group by v.staff_member_id, v.staff_name
          order by count(*) desc, max(v.starts_at) desc limit 1)),
      'data', coalesce((select jsonb_agg(jsonb_build_object(
          'id', h.id, 'starts_at', h.starts_at, 'status', h.status,
          'service_name', h.service_name, 'staff_name', h.staff_name,
          'price_cents', h.price_cents, 'attendance', h.attendance)
        order by h.starts_at desc, h.id desc) from shown h), '[]'),
      'page', jsonb_build_object(
        'has_more', (select count(*) > p_limit from page),
        'next', (select jsonb_build_object('before', h.starts_at, 'before_id', h.id)
          from shown h where (select count(*) > p_limit from page)
          order by h.starts_at, h.id limit 1))
    )
  );
end; $$;

revoke all on function api.customer_history(uuid, uuid, integer, timestamptz, uuid)
  from public, anon, authenticated, app_server, service_role;
grant execute on function api.customer_history(uuid, uuid, integer, timestamptz, uuid) to authenticated;
