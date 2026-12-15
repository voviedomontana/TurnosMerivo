-- Returns the database rules to the pre-v2 version (tag pre-v2, commit 0913f27).
-- Data created with v2 (appointments, attendance, hours, users) is kept.
begin;
drop trigger member_access_guard on public.business_members;
drop trigger business_platform_owner on public.businesses;
drop trigger platform_owner_memberships on public.platform_admins;
drop function api.platform_overview(),api.platform_save_business(uuid,text,text,text),api.platform_save_user(uuid,text,boolean),api.platform_set_public(uuid,boolean),
  api.platform_set_access(uuid,uuid,text),api.calendar(uuid,text,integer),api.calendar_customers(uuid,text),
  api.calendar_book(uuid,uuid,uuid,uuid,text,integer,uuid,text,text,boolean),api.calendar_move(uuid,uuid,uuid,text,integer,boolean),
  api.calendar_cancel(uuid,uuid),api.calendar_walk_in(uuid,uuid,uuid,uuid),api.assign_service_to_team(uuid,uuid),api.mark_visit(uuid,uuid,text,timestamptz),api.save_hours(uuid,uuid,text,jsonb),
  api.decide_hours(uuid,uuid,boolean),api.set_hours_approval(uuid,boolean),api.pending_hours_count(uuid),api.hours_overview(uuid);
drop function app.guard_member_access(),app.ensure_platform_memberships(),app.require_platform_admin(),
  app.platform_audit(uuid,text,text,uuid,jsonb),app.apply_hours(uuid,uuid,text,jsonb),app.hours_payload(text,jsonb),
  app.require_hours_actor(uuid,uuid),app.lock_calendar_appointment(uuid,uuid),app.calendar_start(uuid,text,integer),
  app.inside_hours(uuid,uuid,timestamptz,timestamptz),app.day_intervals(uuid,uuid,date),app.require_calendar_staff(uuid,uuid),
  app.can_use_customer(public.business_members,uuid);
-- app.hours_requests stays: it is private and holds history.
-- The functions below are the exact previous definitions.
create or replace function app.is_active_member(p_business_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from public.business_members m
    join public.users u on u.id=m.user_id
    join public.businesses b on b.id=m.business_id
    where m.business_id=p_business_id and m.user_id=auth.uid()
      and m.status='active' and u.deleted_at is null
      and b.status='active' and b.deleted_at is null
      and ((m.role='barber' and not exists(select 1 from public.platform_admins p where p.user_id=auth.uid()))
        or auth.jwt()->>'aal'='aal2'));
$$;

create or replace function app.require_member(p_business_id uuid, p_manage boolean default false)
returns public.business_members language plpgsql stable security definer set search_path='' as $$
declare v_member public.business_members;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode='PT401'; end if;
  select m.* into v_member from public.business_members m
    join public.users u on u.id=m.user_id
    join public.businesses b on b.id=m.business_id
    join auth.users a on a.id=u.id
    where m.business_id=p_business_id and m.user_id=auth.uid() and m.status='active'
      and u.deleted_at is null and b.deleted_at is null and b.status='active'
      and a.email_confirmed_at is not null;
  if v_member.id is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  if (v_member.role in ('owner','admin') or exists(select 1 from public.platform_admins p where p.user_id=auth.uid()))
    and coalesce(auth.jwt()->>'aal','') <> 'aal2' then
    raise exception 'MFA_REQUIRED' using errcode='PT403';
  end if;
  if p_manage and v_member.role='barber' then raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  return v_member;
end;
$$;
create or replace function app.require_schedule_writer(p_business_id uuid, p_staff_id uuid)
returns public.business_members language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members;
begin
  v_actor := app.require_member(p_business_id, false);
  if v_actor.role = 'barber' and p_staff_id is null then
    raise exception 'FORBIDDEN' using errcode='PT403';
  end if;
  if p_staff_id is not null then
    perform app.require_schedule_staff(p_business_id, p_staff_id);
    if v_actor.role = 'barber' and not exists (
      select 1 from public.staff_members s where s.business_id=p_business_id
        and s.id=p_staff_id and s.member_id=v_actor.id and s.active and s.deleted_at is null
    ) then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  end if;
  return v_actor;
end; $$;
create or replace function app.apply_appointment_change(p_business_id uuid,p_action text,p_id uuid,p_customer uuid,p_staff uuid,p_service uuid,p_start timestamptz,p_reason text,p_actor_user uuid,p_actor_member uuid,p_attempt uuid) returns jsonb language plpgsql volatile set search_path='' as $$
declare v_old public.appointments;v_new public.appointments;v_service public.services;v_link public.staff_services;v_actor public.business_members;v_result jsonb;v_before jsonb;v_event uuid;v_event_type text;v_generation integer;v_trace uuid:=app.current_request_id();
begin
 if p_attempt is null then
  v_actor:=app.require_member(p_business_id,true);if v_actor.id is distinct from p_actor_member or auth.uid() is distinct from p_actor_user then raise exception 'FORBIDDEN' using errcode='PT403';end if;
 elsif p_actor_user is not null or p_actor_member is not null or not exists(select 1 from app.public_attempts where id=p_attempt and business_id=p_business_id) then raise exception 'FORBIDDEN' using errcode='PT403';end if;
 select * into v_old from public.appointments where business_id=p_business_id and id=p_id;
 select * into v_service from public.services where business_id=p_business_id and id=p_service;
 select * into v_link from public.staff_services where business_id=p_business_id and staff_member_id=p_staff and service_id=p_service;
 if p_action='create' then
  insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by,creator_type,creator_attempt_id)
   values(p_id,p_business_id,p_customer,p_staff,p_service,p_start,p_start,p_start,v_service.name,(app.service_price(p_business_id,p_staff,p_service,clock_timestamp())->>'price_cents')::integer,coalesce(v_link.duration_override_minutes,v_service.duration_minutes),v_service.buffer_minutes,p_actor_user,case when p_attempt is null then 'user' else 'public' end,p_attempt) returning * into v_new;v_event_type:='created';
 else
  v_before:=jsonb_build_object('status',v_old.status,'version',v_old.version,'starts_at',v_old.starts_at,'ends_at',v_old.ends_at,'blocked_until',v_old.blocked_until);
  update app.appointment_occupancy set released_at=clock_timestamp() where business_id=p_business_id and appointment_id=p_id and released_at is null;
  if p_action='reschedule' then update public.appointments set starts_at=p_start where business_id=p_business_id and id=p_id returning * into v_new;v_event_type:='rescheduled';
  else update public.appointments set status='cancelled' where business_id=p_business_id and id=p_id returning * into v_new;v_event_type:='cancelled';end if;
 end if;
 if p_action<>'cancel' then
  select coalesce(max(generation),0)+1 into v_generation from app.appointment_occupancy where business_id=p_business_id and appointment_id=p_id;
  insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) values(p_business_id,p_id,p_staff,v_generation,v_new.starts_at,v_new.blocked_until);
 end if;
 v_result:=jsonb_build_object('id',p_id,'business_id',p_business_id,'status',v_new.status,'version',v_new.version,'starts_at',v_new.starts_at,'ends_at',v_new.ends_at,'blocked_until',v_new.blocked_until);
 insert into public.appointment_events(business_id,appointment_id,version,event_type,actor_user_id,actor_member_id,reason,before_data,after_data,request_id,actor_type,actor_attempt_id) values(p_business_id,p_id,v_new.version,v_event_type,p_actor_user,p_actor_member,p_reason,v_before,v_result,v_trace,case when p_attempt is null then 'user' else 'public' end,p_attempt) returning id into v_event;
 insert into app.appointment_outbox(business_id,event_id,appointment_id,version,event_type,payload) values(p_business_id,v_event,p_id,v_new.version,v_event_type,jsonb_build_object('appointment_id',p_id,'event_id',v_event,'version',v_new.version));
 insert into public.audit_logs(business_id,actor_type,actor_user_id,action,entity_type,entity_id,before_data,after_data,request_id,actor_attempt_id) values(p_business_id,case when p_attempt is null then 'user' else 'public' end,p_actor_user,'appointment.'||v_event_type,'appointment',p_id,v_before,v_result,v_trace,p_attempt);
 return v_result;
end;$$;
create or replace function app.guard_appointment() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'IMMUTABLE_APPOINTMENT' using errcode='PT409';end if;
 if tg_op='UPDATE' then
  if (new.id,new.business_id,new.customer_id,new.staff_member_id,new.service_id,new.created_at,new.created_by,new.creator_type,new.creator_attempt_id,new.service_name_snapshot,new.price_cents_snapshot,new.currency,new.duration_minutes_snapshot,new.buffer_minutes_snapshot) is distinct from (old.id,old.business_id,old.customer_id,old.staff_member_id,old.service_id,old.created_at,old.created_by,old.creator_type,old.creator_attempt_id,old.service_name_snapshot,old.price_cents_snapshot,old.currency,old.duration_minutes_snapshot,old.buffer_minutes_snapshot) then raise exception 'IMMUTABLE_SNAPSHOT' using errcode='PT409';end if;
  if old.status='cancelled' then raise exception 'IMMUTABLE_APPOINTMENT' using errcode='PT409';end if;
 end if;
 new.ends_at:=((new.starts_at at time zone 'UTC')+make_interval(mins=>new.duration_minutes_snapshot)) at time zone 'UTC';
 new.blocked_until:=((new.ends_at at time zone 'UTC')+make_interval(mins=>new.buffer_minutes_snapshot)) at time zone 'UTC';
 if new.status='cancelled' then new.cancelled_at:=clock_timestamp();else new.cancelled_at:=null;end if;return new;
end;$$;
commit;
