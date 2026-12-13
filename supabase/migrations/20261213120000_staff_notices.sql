-- In-app staff notices: a read-only projection of the existing appointment
-- events plus one per-person "seen until" marker. No booking state changes, no
-- outbound messages, no contacts, notes, reasons or prices in the projection.
create table app.staff_notice_reads (
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references public.users(id),
  last_seen_at timestamptz not null check (isfinite(last_seen_at)),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (business_id, user_id)
);
alter table app.staff_notice_reads enable row level security;
alter table app.staff_notice_reads force row level security;
revoke all on app.staff_notice_reads from public, anon, authenticated, app_server, service_role;

create index appointment_events_notices on public.appointment_events (business_id, created_at desc, id desc);

-- Events the caller may see: owner/admin (MFA enforced by require_member) see
-- their business; a barber only events of appointments of the active staff
-- profile linked to their own membership. The caller's own actions are omitted.
create function app.visible_staff_notices(p_business_id uuid, p_actor public.business_members)
returns table (id uuid, created_at timestamptz, appointment_id uuid, event_type text,
  actor_type text, before_data jsonb, after_data jsonb, staff_member_id uuid,
  customer_id uuid, service_name text)
language sql stable set search_path = '' as $$
  select e.id, e.created_at, e.appointment_id, e.event_type, e.actor_type,
    e.before_data, e.after_data, a.staff_member_id, a.customer_id, a.service_name_snapshot
  from public.appointment_events e
  join public.appointments a on a.business_id = e.business_id and a.id = e.appointment_id
  join public.staff_members s on s.business_id = a.business_id and s.id = a.staff_member_id
  where e.business_id = p_business_id
    and e.created_at >= clock_timestamp() - interval '30 days'
    and e.actor_user_id is distinct from p_actor.user_id
    and (p_actor.role <> 'barber' or (s.member_id = p_actor.id and s.active and s.deleted_at is null));
$$;

create function api.list_staff_notices(
  p_business_id uuid, p_limit integer default 30,
  p_before timestamptz default null, p_before_id uuid default null
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor public.business_members; v_zone text; v_seen timestamptz;
begin
  v_actor := app.require_member(p_business_id, false);
  if p_limit is null or p_limit not between 1 and 100
    or (p_before is null) <> (p_before_id is null)
    or (p_before is not null and not isfinite(p_before)) then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  select b.timezone into v_zone from public.businesses b where b.id = p_business_id;
  select r.last_seen_at into v_seen from app.staff_notice_reads r
    where r.business_id = p_business_id and r.user_id = v_actor.user_id;
  return (
    with candidates as materialized (
      select n.* from app.visible_staff_notices(p_business_id, v_actor) n
      where p_before is null or (n.created_at, n.id) < (p_before, p_before_id)
      order by n.created_at desc, n.id desc limit p_limit + 1
    ), visible as (select * from candidates order by created_at desc, id desc limit p_limit)
    select jsonb_build_object(
      'timezone', v_zone, 'now', clock_timestamp(), 'last_seen_at', v_seen,
      'data', coalesce((select jsonb_agg(jsonb_build_object(
          'id', v.id, 'appointment_id', v.appointment_id, 'event_type', v.event_type,
          'origin', case when v.actor_type = 'public' then 'public' else 'team' end,
          'created_at', v.created_at,
          'starts_at', v.after_data->>'starts_at',
          'previous_starts_at', case when v.event_type = 'rescheduled' then v.before_data->>'starts_at' end,
          'service_name', v.service_name, 'staff_name', s.display_name,
          'customer_name', c.full_name,
          'unread', v_seen is null or v.created_at > v_seen
        ) order by v.created_at desc, v.id desc)
        from visible v
        join public.staff_members s on s.business_id = p_business_id and s.id = v.staff_member_id
        join public.customers c on c.business_id = p_business_id and c.id = v.customer_id), '[]'::jsonb),
      'page', jsonb_build_object('has_more', (select count(*) > p_limit from candidates),
        'next', case when (select count(*) > p_limit from candidates) then
          (select jsonb_build_object('before', v.created_at, 'before_id', v.id)
             from visible v order by v.created_at, v.id limit 1) end)
    )
  );
end; $$;

create function api.staff_notice_unread_count(p_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_actor public.business_members; v_seen timestamptz; v_count integer; v_latest timestamptz;
begin
  v_actor := app.require_member(p_business_id, false);
  select r.last_seen_at into v_seen from app.staff_notice_reads r
    where r.business_id = p_business_id and r.user_id = v_actor.user_id;
  select count(*)::integer, max(n.created_at) into v_count, v_latest from (
    select n.created_at from app.visible_staff_notices(p_business_id, v_actor) n
    where v_seen is null or n.created_at > v_seen limit 100) n;
  return jsonb_build_object('unread', v_count, 'latest_at', v_latest);
end; $$;

-- Monotonic and naturally idempotent: repeating the call never moves the
-- marker backwards and never past the server clock.
create function api.mark_staff_notices_read(p_business_id uuid, p_until timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_actor public.business_members; v_until timestamptz; v_seen timestamptz;
begin
  v_actor := app.require_member(p_business_id, false);
  if p_until is null or not isfinite(p_until) then
    raise exception 'VALIDATION_ERROR' using errcode = 'PT400';
  end if;
  v_until := least(p_until, clock_timestamp());
  insert into app.staff_notice_reads(business_id, user_id, last_seen_at)
    values (p_business_id, v_actor.user_id, v_until)
    on conflict (business_id, user_id) do update
      set last_seen_at = greatest(app.staff_notice_reads.last_seen_at, excluded.last_seen_at),
        updated_at = clock_timestamp()
    returning last_seen_at into v_seen;
  return jsonb_build_object('last_seen_at', v_seen);
end; $$;

revoke all on function app.visible_staff_notices(uuid, public.business_members),
  api.list_staff_notices(uuid, integer, timestamptz, uuid),
  api.staff_notice_unread_count(uuid),
  api.mark_staff_notices_read(uuid, timestamptz)
  from public, anon, authenticated, app_server, service_role;
grant execute on function api.list_staff_notices(uuid, integer, timestamptz, uuid),
  api.staff_notice_unread_count(uuid),
  api.mark_staff_notices_read(uuid, timestamptz) to authenticated;
