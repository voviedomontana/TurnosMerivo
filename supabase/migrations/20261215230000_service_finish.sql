-- "Finalizó": closes an attended visit and records how long the service took
-- (arrival to finish). The columns already existed; this exposes them.
-- Older screens keep working: api.calendar only gains fields.
-- supabase/rollback/20261215230000_service_finish.sql restores the previous functions.
create function app.visit_open(p_status text,p_arrived_at timestamptz,p_now timestamptz)
returns boolean language sql immutable set search_path='' as $$
  -- A forgotten visit is not finished days later with a meaningless duration.
  select p_status in ('arrived','in_service') and p_now-p_arrived_at<interval '12 hours';
$$;
revoke all on function app.visit_open(text,timestamptz,timestamptz) from public,anon,authenticated,app_server,service_role;

create or replace function api.calendar(p_business_id uuid,p_from text default null,p_days integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members; v_zone text; v_from date; v_start timestamptz; v_end timestamptz; v_now timestamptz:=clock_timestamp();
begin
  v_actor:=app.require_member(p_business_id,false);
  select timezone into v_zone from public.businesses where id=p_business_id;
  v_from:=case when p_from is null then (v_now at time zone v_zone)::date else app.schedule_date(p_from) end;
  if p_days is null or p_days not between 1 and 7 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  v_start:=v_from::timestamp at time zone v_zone; v_end:=(v_from+p_days)::timestamp at time zone v_zone;
  return (
    with team as materialized (
      select s.* from public.staff_members s where s.business_id=p_business_id
        and (v_actor.role<>'barber' or s.member_id=v_actor.id)
        and ((s.active and s.deleted_at is null) or (v_actor.role<>'barber' and exists(select 1 from public.appointments a
          where a.business_id=p_business_id and a.staff_member_id=s.id and a.status='confirmed' and a.starts_at>=v_start and a.starts_at<v_end)))
    )
    select jsonb_build_object('from',v_from,'days',p_days,'timezone',v_zone,'now',v_now,
      'today',(v_now at time zone v_zone)::date,
      'now_minute',extract(hour from v_now at time zone v_zone)::integer*60+extract(minute from v_now at time zone v_zone)::integer,
      'can_manage',v_actor.role<>'barber',
      'staff',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.display_name,'active',t.active and t.deleted_at is null,
        'hours',(select jsonb_object_agg(d::date::text,app.day_intervals(p_business_id,t.id,d::date))
          from generate_series(v_from::timestamp,(v_from+p_days-1)::timestamp,interval '1 day') d),
        'services',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,
            'duration_minutes',coalesce(l.duration_override_minutes,v.duration_minutes),
            'price_cents',(app.service_price(p_business_id,t.id,v.id,v_now)->>'price_cents')::integer) order by v.sort_order,lower(v.name))
          from public.staff_services l join public.services v on v.business_id=l.business_id and v.id=l.service_id
          where l.business_id=p_business_id and l.staff_member_id=t.id and v.active and v.deleted_at is null),'[]'))
        order by t.sort_order,lower(t.display_name),t.id) from team t),'[]'),
      'appointments',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'staff_id',a.staff_member_id,
        'customer_name',c.full_name,'phone',c.phone_raw,'service_name',a.service_name_snapshot,'price_cents',a.price_cents_snapshot,
        'date',(a.starts_at at time zone v_zone)::date,
        'start_minute',extract(hour from a.starts_at at time zone v_zone)::integer*60+extract(minute from a.starts_at at time zone v_zone)::integer,
        'duration_minutes',a.duration_minutes_snapshot,'online',a.creator_type='public',
        'visit',case when k.status is null or k.status='unmarked' then 'pending' when k.status='absent' then 'absent' else 'attended' end,
        'marked_at',case when k.status<>'unmarked' then k.updated_at end,'arrived_at',k.arrived_at,
        'late_minutes',case when k.arrived_at is not null then greatest(0,floor(extract(epoch from k.arrived_at-k.scheduled_start_at)/60))::integer end,
        'finished_at',k.completed_at,
        'service_minutes',case when k.completed_at is not null then greatest(0,floor(extract(epoch from k.completed_at-k.arrived_at)/60))::integer end,
        'can_finish',coalesce(app.visit_open(k.status,k.arrived_at,v_now),false))
        order by a.starts_at,a.id)
        from public.appointments a join team t on t.id=a.staff_member_id
        join public.customers c on c.business_id=a.business_id and c.id=a.customer_id
        left join app.appointment_attendance k on k.business_id=a.business_id and k.appointment_id=a.id
        where a.business_id=p_business_id and a.status='confirmed' and a.starts_at>=v_start and a.starts_at<v_end),'[]'),
      'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'staff_id',t.id,'shop',b.staff_member_id is null,'date',d::date,
        'start_minute',greatest(0,extract(epoch from (b.starts_at at time zone v_zone)-d)/60)::integer,
        'end_minute',least(1440,extract(epoch from (b.ends_at at time zone v_zone)-d)/60)::integer) order by b.starts_at)
        from public.time_blocks b join team t on b.staff_member_id is null or b.staff_member_id=t.id
        cross join generate_series(v_from::timestamp,(v_from+p_days-1)::timestamp,interval '1 day') d
        where b.business_id=p_business_id and b.deleted_at is null
          and b.starts_at at time zone v_zone<d+interval '1 day' and b.ends_at at time zone v_zone>d),'[]'))
  );
end; $$;

create or replace function api.mark_visit(p_business_id uuid,p_id uuid,p_visit text,p_arrived_at timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_current app.appointment_attendance; v_version integer; v_starts timestamptz; v_future boolean; v_status text;
begin
  perform app.require_attendance_appointment(p_business_id,p_id);
  v_status:=case p_visit when 'attended' then 'arrived' when 'reopened' then 'arrived' when 'finished' then 'completed' when 'absent' then 'absent' when 'pending' then 'unmarked' end;
  if v_status is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  perform 1 from public.businesses where id=p_business_id for update;
  select a.version,a.starts_at,(a.starts_at at time zone b.timezone)::date>(clock_timestamp() at time zone b.timezone)::date
    into v_version,v_starts,v_future
    from public.appointments a join public.businesses b on b.id=a.business_id where a.business_id=p_business_id and a.id=p_id;
  if v_future and v_status<>'unmarked' then raise exception 'ATTENDANCE_NOT_STARTED' using errcode='PT409'; end if;
  if p_arrived_at is not null and abs(extract(epoch from p_arrived_at-v_starts))>86400 then
    raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  select * into v_current from app.appointment_attendance where business_id=p_business_id and appointment_id=p_id;
  if p_visit in ('finished','reopened') and p_arrived_at is not null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if v_current.status='completed' and p_visit not in ('finished','reopened') then
    -- A screen opened before the finish must never erase it.
    if p_visit='attended' and p_arrived_at is null then return app.attendance_projection(p_business_id,p_id); end if;
    raise exception 'PRECONDITION_FAILED' using errcode='PT412';
  end if;
  if p_visit='reopened' and v_current.status is distinct from 'completed' then raise exception 'PRECONDITION_FAILED' using errcode='PT412'; end if;
  if p_visit='finished' and v_current.status is distinct from 'completed'
    and not coalesce(app.visit_open(v_current.status,v_current.arrived_at,clock_timestamp()),false) then
    raise exception 'VISIT_NOT_OPEN' using errcode='PT409'; end if;
  if coalesce(v_current.status,'unmarked')=v_status and p_arrived_at is null then return app.attendance_projection(p_business_id,p_id); end if;
  perform api.mark_attendance(p_business_id,p_id,v_status,gen_random_uuid(),coalesce(v_current.version,0),v_version,p_arrived_at,
    case when v_current.version is not null then 'Corrección desde la agenda' end);
  return app.attendance_projection(p_business_id,p_id);
end; $$;
