-- Service states on top of attendance: arrived -> in service -> completed.
-- Still an observation: booking status, occupancy, prices and public flows are
-- untouched. Replaces three attendance functions keeping their signatures and
-- grants; the applied attendance migration is not edited.
alter table app.appointment_attendance
  drop constraint appointment_attendance_status_check,
  drop constraint appointment_attendance_check,
  add column started_at timestamptz check (isfinite(started_at)),
  add column completed_at timestamptz check (isfinite(completed_at)),
  add constraint appointment_attendance_status_check
    check (status in ('unmarked', 'arrived', 'in_service', 'completed', 'absent')),
  add constraint appointment_attendance_arrival_check
    check ((status in ('arrived', 'in_service', 'completed')) = (arrived_at is not null)),
  add constraint appointment_attendance_started_check
    check ((status in ('in_service', 'completed')) = (started_at is not null)),
  add constraint appointment_attendance_completed_check
    check ((status = 'completed') = (completed_at is not null)),
  add constraint appointment_attendance_order_check
    check (started_at is null or started_at >= arrived_at - interval '1 minute'),
  add constraint appointment_attendance_completion_order_check
    check (completed_at is null or completed_at >= started_at);

create or replace function app.attendance_projection(p_business_id uuid, p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'appointment_version', a.version, 'appointment_status', a.status,
    'customer_name', c.full_name, 'staff_name', s.display_name,
    'service_name', a.service_name_snapshot, 'starts_at', a.starts_at,
    'scheduled_start_at', coalesce(t.scheduled_start_at, a.starts_at),
    'status', coalesce(t.status, 'unmarked'), 'arrived_at', t.arrived_at,
    'started_at', t.started_at, 'completed_at', t.completed_at,
    'version', coalesce(t.version, 0), 'updated_at', t.updated_at,
    'late', coalesce(t.arrived_at is not null and t.arrived_at > t.scheduled_start_at + interval '30 minutes', false),
    'delay_minutes', case when t.arrived_at is not null then greatest(0, floor(extract(epoch from t.arrived_at - t.scheduled_start_at) / 60))::integer else null end
  ) from public.appointments a
  join public.customers c on c.business_id = a.business_id and c.id = a.customer_id
  join public.staff_members s on s.business_id = a.business_id and s.id = a.staff_member_id
  left join app.appointment_attendance t on t.business_id = a.business_id and t.appointment_id = a.id
  where a.business_id = p_business_id and a.id = p_id;
$$;

create or replace function api.mark_attendance(
  p_business_id uuid, p_id uuid, p_status text, p_key uuid,
  p_expected integer default null, p_appointment_expected integer default null,
  p_arrived_at timestamptz default null, p_reason text default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_actor public.business_members; v_appointment public.appointments;
  v_current app.appointment_attendance; v_previous app.attendance_requests;
  v_hash bytea; v_result jsonb; v_before jsonb; v_arrived timestamptz;
  v_reason text; v_trace uuid := app.current_request_id(); v_now timestamptz;
  v_started timestamptz; v_completed timestamptz; v_forward boolean;
begin
  perform app.require_attendance_appointment(p_business_id, p_id);
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  -- All S2/catalog/schedule/booking writers coordinate this same root first.
  perform 1 from public.businesses where id = p_business_id for update;
  v_actor := app.require_attendance_appointment(p_business_id, p_id);
  select a.* into v_appointment from public.appointments a
    where a.business_id = p_business_id and a.id = p_id for update;
  if p_key is null or p_status is null or p_status not in ('unmarked', 'arrived', 'in_service', 'completed', 'absent')
    or (p_arrived_at is not null and (p_status <> 'arrived' or not isfinite(p_arrived_at))) then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  v_reason := app.schedule_reason(p_reason);
  v_hash := extensions.digest(jsonb_build_array(1, p_id, p_status, p_expected,
    p_appointment_expected, to_char(p_arrived_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), v_reason)::text, 'sha256');
  select r.* into v_previous from app.attendance_requests r
    where r.business_id = p_business_id and r.user_id = auth.uid() and r.key = p_key;
  if v_previous.key is not null and v_previous.created_at > clock_timestamp() - interval '48 hours' then
    if v_previous.request_hash <> v_hash then
      raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode = 'PT409';
    end if;
    return v_previous.result;
  end if;
  select t.* into v_current from app.appointment_attendance t
    where t.business_id = p_business_id and t.appointment_id = p_id for update;
  if p_expected is null or p_appointment_expected is null then
    raise exception 'PRECONDITION_REQUIRED' using errcode = 'PT428';
  end if;
  if p_expected <> coalesce(v_current.version, 0) or p_appointment_expected <> v_appointment.version then
    raise exception 'PRECONDITION_FAILED' using errcode = 'PT412';
  end if;
  if v_appointment.status <> 'confirmed' then
    raise exception 'ATTENDANCE_STATE_CONFLICT' using errcode = 'PT409';
  end if;
  -- Moving forward through arrival, service and completion is the normal day
  -- flow and needs no reason. Any other change of a recorded value is a
  -- correction and keeps requiring one.
  -- Absent and unknown positions never count as forward (coalesce keeps NULL out).
  v_forward := coalesce(v_current.version is not null and p_arrived_at is null
    and coalesce(array_position(array['unmarked', 'arrived', 'in_service', 'completed'], p_status), 0)
      > coalesce(array_position(array['unmarked', 'arrived', 'in_service', 'completed'], v_current.status), 99), false);
  if v_current.version is not null and v_reason is null and not v_forward then
    raise exception 'CORRECTION_REASON_REQUIRED' using errcode = 'PT400';
  end if;
  v_now := clock_timestamp();
  if p_status = 'absent' and v_appointment.starts_at > v_now then
    raise exception 'ATTENDANCE_NOT_STARTED' using errcode = 'PT409';
  end if;
  v_arrived := case when p_status in ('arrived', 'in_service', 'completed') then coalesce(p_arrived_at,
    case when v_current.status in ('arrived', 'in_service', 'completed') then v_current.arrived_at end, v_now) end;
  v_started := case when p_status in ('in_service', 'completed') then
    coalesce(case when v_current.status in ('in_service', 'completed') then v_current.started_at end, v_now) end;
  v_completed := case when p_status = 'completed' then
    coalesce(case when v_current.status = 'completed' then v_current.completed_at end, v_now) end;
  if v_arrived > v_now then raise exception 'VALIDATION_ERROR' using errcode = 'PT400'; end if;
  v_before := app.attendance_projection(p_business_id, p_id);
  insert into app.appointment_attendance(business_id, appointment_id, status, scheduled_start_at,
    arrived_at, started_at, completed_at, version, updated_by, updated_at)
    values(p_business_id, p_id, p_status, v_appointment.starts_at, v_arrived, v_started, v_completed,
      coalesce(v_current.version, 0) + 1, auth.uid(), v_now)
    on conflict (business_id, appointment_id) do update set
      status = excluded.status, scheduled_start_at = excluded.scheduled_start_at,
      arrived_at = excluded.arrived_at, started_at = excluded.started_at,
      completed_at = excluded.completed_at, version = excluded.version,
      updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  v_result := app.attendance_projection(p_business_id, p_id);
  -- Events/audit/ledger contain metadata only, never client contacts or notes.
  insert into app.attendance_events(business_id, appointment_id, version, actor_member_id,
    before_data, after_data, correction_reason, request_id)
    values(p_business_id, p_id, (v_result->>'version')::integer, v_actor.id,
      jsonb_build_object('status', v_before->>'status', 'version', v_before->'version', 'arrived_at', v_before->'arrived_at', 'started_at', v_before->'started_at', 'completed_at', v_before->'completed_at', 'scheduled_start_at', v_before->'scheduled_start_at'),
      jsonb_build_object('status', p_status, 'version', v_result->'version', 'arrived_at', v_arrived, 'started_at', v_started, 'completed_at', v_completed, 'scheduled_start_at', v_appointment.starts_at), v_reason, v_trace);
  insert into public.audit_logs(business_id, actor_type, actor_user_id, action, entity_type,
    entity_id, before_data, after_data, request_id)
    values(p_business_id, 'user', auth.uid(), 'attendance.mark', 'appointment', p_id,
      jsonb_build_object('status', v_before->>'status', 'version', v_before->'version'),
      jsonb_build_object('status', p_status, 'version', v_result->'version'), v_trace);
  -- Store only the response metadata, not customer names, in the replay ledger.
  insert into app.attendance_requests(business_id, user_id, key, request_hash, result, origin_request_id)
    values(p_business_id, auth.uid(), p_key, v_hash,
      v_result - array['customer_name', 'staff_name', 'service_name'], v_trace)
    on conflict (business_id, user_id, key) do update set request_hash = excluded.request_hash,
      result = excluded.result, origin_request_id = excluded.origin_request_id, created_at = clock_timestamp();
  return v_result - array['customer_name', 'staff_name', 'service_name'];
end; $$;

create or replace function api.list_attendance_page(
  p_business_id uuid, p_from text default null, p_days integer default 1,
  p_incidents boolean default false, p_limit integer default 50, p_cursor text default null
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor public.business_members; v_zone text; v_from date; v_cursor jsonb;
  v_start timestamptz; v_id uuid; v_filter text;
begin
  v_actor := app.require_member(p_business_id, false);
  select b.timezone into v_zone from public.businesses b where b.id = p_business_id;
  v_from := case when p_from is null then (clock_timestamp() at time zone v_zone)::date else app.schedule_date(p_from) end;
  if p_days is null or p_days not between 1 and 31 or p_limit is null or p_limit not between 1 and 200 or p_incidents is null then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  v_filter := encode(extensions.digest(jsonb_build_array(v_from, p_days, p_incidents, auth.uid())::text, 'sha256'), 'hex');
  if p_cursor is not null then begin
    if length(p_cursor) not between 1 and 1024 or p_cursor !~ '^[A-Za-z0-9_-]+$' then raise exception 'Invalid cursor'; end if;
    v_cursor := convert_from(decode(translate(p_cursor, '-_', '+/') || repeat('=', (4-length(p_cursor)%4)%4), 'base64'), 'UTF8')::jsonb;
    if jsonb_typeof(v_cursor) is distinct from 'object' or (select count(*) from jsonb_object_keys(v_cursor)) <> 5
      or v_cursor->>'v' is distinct from '1' or v_cursor->>'business_id' is distinct from p_business_id::text
      or v_cursor->>'filter_hash' is distinct from v_filter or jsonb_typeof(v_cursor->'id') is distinct from 'string'
      or jsonb_typeof(v_cursor->'starts_at') is distinct from 'string' then raise exception 'Invalid cursor'; end if;
    v_start := (v_cursor->>'starts_at')::timestamptz; v_id := (v_cursor->>'id')::uuid;
    if not isfinite(v_start) or v_id is null or v_start is null then raise exception 'Invalid cursor'; end if;
  exception when others then raise exception 'VALIDATION_ERROR' using errcode = 'PT400'; end; end if;
  return (
    with candidates as materialized (
      select a.id, a.starts_at from public.appointments a
      join public.staff_members s on s.business_id = a.business_id and s.id = a.staff_member_id
      left join app.appointment_attendance t on t.business_id = a.business_id and t.appointment_id = a.id
      where a.business_id = p_business_id
        and (v_actor.role <> 'barber' or (s.member_id = v_actor.id and s.active and s.deleted_at is null))
        and a.starts_at >= v_from::timestamp at time zone v_zone
        and a.starts_at < (v_from + p_days)::timestamp at time zone v_zone
        and (not p_incidents or t.status = 'absent' or (t.arrived_at is not null and t.arrived_at > t.scheduled_start_at + interval '30 minutes'))
        and (v_start is null or (a.starts_at, a.id) > (v_start, v_id))
      order by a.starts_at, a.id limit p_limit + 1
    ), visible as (select * from candidates order by starts_at, id limit p_limit)
    select jsonb_build_object('from', v_from, 'days', p_days, 'timezone', v_zone, 'now', clock_timestamp(),
      'data', coalesce((select jsonb_agg(app.attendance_projection(p_business_id, v.id) order by v.starts_at, v.id) from visible v), '[]'::jsonb),
      'page', jsonb_build_object('has_more', (select count(*) > p_limit from candidates), 'next_cursor',
        case when (select count(*) > p_limit from candidates) then
          (select rtrim(translate(replace(encode(convert_to(jsonb_build_object('v', 1, 'business_id', p_business_id,
            'starts_at', v.starts_at, 'id', v.id, 'filter_hash', v_filter)::text, 'UTF8'), 'base64'), E'\n', ''), '+/', '-_'), '=')
           from visible v order by v.starts_at desc, v.id desc limit 1) else null end))
  );
end; $$;
