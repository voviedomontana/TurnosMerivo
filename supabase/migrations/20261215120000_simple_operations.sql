-- V2: simpler operations on top of the existing engine.
-- Additive: the previous app version keeps working on this schema, with three
-- different rules: admins no longer grant access, barbers propose hours, and the
-- database asks only owners for the authenticator.
-- supabase/rollback/20261215120000_simple_operations.sql restores the previous rules.

------------------------------------------------------------------------------
-- 1. Platform owner: manages every user and business from the console.
------------------------------------------------------------------------------
create function app.require_platform_admin()
returns uuid language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode='PT401'; end if;
  if not exists(select 1 from public.platform_admins p join public.users u on u.id=p.user_id
    where p.user_id=auth.uid() and u.deleted_at is null) then
    raise exception 'FORBIDDEN' using errcode='PT403';
  end if;
  if coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'MFA_REQUIRED' using errcode='PT403'; end if;
  return auth.uid();
end; $$;

-- Only owners need the authenticator. Admins and barbers sign in with email and
-- password; they can never grant access, so the owner's authority stays apart.
create or replace function app.is_active_member(p_business_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from public.business_members m
    join public.users u on u.id=m.user_id
    join public.businesses b on b.id=m.business_id
    where m.business_id=p_business_id and m.user_id=auth.uid()
      and m.status='active' and u.deleted_at is null
      and b.status='active' and b.deleted_at is null
      and ((m.role<>'owner' and not exists(select 1 from public.platform_admins p where p.user_id=auth.uid()))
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
  if (v_member.role='owner' or exists(select 1 from public.platform_admins p where p.user_id=auth.uid()))
    and coalesce(auth.jwt()->>'aal','') <> 'aal2' then
    raise exception 'MFA_REQUIRED' using errcode='PT403';
  end if;
  if p_manage and v_member.role='barber' then raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  return v_member;
end;
$$;

-- A platform owner is an owner of every business, so every existing rule applies as is.
create function app.ensure_platform_memberships()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.business_members(business_id,user_id,role,status,accepted_at)
    select b.id,p.user_id,'owner','active',now()
    from public.platform_admins p cross join public.businesses b where b.deleted_at is null
    on conflict (business_id,user_id) where user_id is not null
    do update set role='owner',status='active'
    where (business_members.role,business_members.status) is distinct from ('owner','active');
  return null;
end; $$;
create trigger business_platform_owner after insert on public.businesses
  for each statement execute function app.ensure_platform_memberships();
create trigger platform_owner_memberships after insert on public.platform_admins
  for each statement execute function app.ensure_platform_memberships();

-- Only when there is no ambiguity: a single owner across the whole platform.
insert into public.platform_admins(user_id)
  select min(m.user_id::text)::uuid from public.business_members m
  where m.role='owner' and m.status='active'
    and not exists(select 1 from public.platform_admins)
  having count(distinct m.user_id)=1;

-- Business admins run their shop; access is granted by the owner only.
create function app.guard_member_access()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null and exists(select 1 from public.business_members a
    where a.business_id=new.business_id and a.user_id=auth.uid() and a.role='admin' and a.status='active') then
    raise exception 'FORBIDDEN' using errcode='PT403';
  end if;
  return new;
end; $$;
create trigger member_access_guard before insert or update on public.business_members
  for each row execute function app.guard_member_access();

create function app.platform_audit(p_business_id uuid,p_action text,p_type text,p_id uuid,p_data jsonb)
returns void language sql volatile set search_path='' as $$
  insert into public.audit_logs(business_id,actor_type,actor_user_id,action,entity_type,entity_id,after_data,request_id)
    values(p_business_id,'platform_admin',auth.uid(),p_action,p_type,p_id,p_data,app.current_request_id());
$$;

create function api.platform_overview()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform app.require_platform_admin();
  return jsonb_build_object(
    'businesses',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'slug',b.slug::text,'status',b.status,
      'public_page',coalesce(s.public_booking_enabled,false)) order by lower(b.name),b.id)
      from public.businesses b left join public.business_settings s on s.business_id=b.id where b.deleted_at is null),'[]'),
    'users',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'email',u.email::text,'full_name',u.full_name,
      'active',u.deleted_at is null,
      'platform_admin',exists(select 1 from public.platform_admins p where p.user_id=u.id),
      'has_mfa',exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status::text='verified'),
      'access',coalesce((select jsonb_agg(jsonb_build_object('business_id',m.business_id,'role',m.role) order by m.created_at)
        from public.business_members m where m.user_id=u.id and m.status='active'),'[]'))
      order by lower(coalesce(u.full_name,u.email::text)),u.id) from public.users u),'[]'));
end; $$;

create function api.platform_save_business(p_id uuid,p_name text,p_slug text,p_status text default 'active')
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_id uuid; v_name text:=app.customer_text(p_name,120);
begin
  perform app.require_platform_admin();
  if v_name is null or p_status is null or p_status not in ('active','suspended') then
    raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if p_id is null then
    if p_slug is null or not app.is_valid_business_slug(p_slug) then raise exception 'INVALID_SLUG' using errcode='PT400'; end if;
    if exists(select 1 from public.businesses where slug=p_slug::extensions.citext) then raise exception 'SLUG_TAKEN' using errcode='PT409'; end if;
    v_id:=app.create_business(p_slug,v_name);
  else
    -- The public address never changes here: customers keep their links.
    update public.businesses set name=v_name,status=p_status where id=p_id and deleted_at is null returning id into v_id;
    if v_id is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  end if;
  perform app.platform_audit(v_id,'platform.business','business',v_id,jsonb_build_object('name',v_name,'status',p_status));
  return jsonb_build_object('id',v_id);
end; $$;

-- Opens or closes /b/<slug>. Online bookings keep their own server switch.
create function api.platform_set_public(p_business_id uuid,p_open boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.require_platform_admin();
  if p_open is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  update public.business_settings s set public_booking_enabled=p_open from public.businesses b
    where s.business_id=p_business_id and b.id=s.business_id and b.deleted_at is null;
  if not found then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  perform app.platform_audit(p_business_id,'platform.public_page','business',p_business_id,jsonb_build_object('open',p_open));
  return jsonb_build_object('id',p_business_id);
end; $$;

create function api.platform_save_user(p_user_id uuid,p_full_name text,p_active boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_name text:=app.customer_text(p_full_name,100);
begin
  perform app.require_platform_admin();
  if p_active is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if not p_active and exists(select 1 from public.platform_admins where user_id=p_user_id) then
    raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  update public.users set full_name=v_name,
    deleted_at=case when p_active then null else coalesce(deleted_at,now()) end where id=p_user_id;
  if not found then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  perform app.platform_audit(null,'platform.user','user',p_user_id,jsonb_build_object('active',p_active));
  return jsonb_build_object('id',p_user_id);
end; $$;

-- p_role null removes the access. A barber gets a ready-to-book professional profile.
create function api.platform_set_access(p_user_id uuid,p_business_id uuid,p_role text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_member uuid; v_name text; v_staff uuid; v_found integer;
begin
  perform app.require_platform_admin();
  if p_role is not null and p_role not in ('admin','barber') then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  perform 1 from public.businesses where id=p_business_id and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  select left(coalesce(nullif(btrim(full_name),''),split_part(email::text,'@',1)),100) into v_name from public.users where id=p_user_id;
  if v_name is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  if exists(select 1 from public.platform_admins where user_id=p_user_id) then raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  if p_role is null then
    update public.business_members set status='suspended' where business_id=p_business_id and user_id=p_user_id returning id into v_member;
    update public.staff_members set active=false where business_id=p_business_id and member_id=v_member and deleted_at is null;
  else
    insert into public.business_members(business_id,user_id,role,status,invited_by,accepted_at)
      values(p_business_id,p_user_id,p_role,'active',auth.uid(),now())
      on conflict (business_id,user_id) where user_id is not null do update set role=excluded.role,status='active'
      returning id into v_member;
    select id into v_staff from public.staff_members where business_id=p_business_id and member_id=v_member and deleted_at is null;
    if v_staff is not null then
      update public.staff_members set active=true where id=v_staff and not active;
    elsif p_role='barber' then
      -- Reuse the profile the shop had already created without an account.
      select count(*)::integer,min(id::text)::uuid into v_found,v_staff from public.staff_members
        where business_id=p_business_id and member_id is null and deleted_at is null and lower(btrim(display_name))=lower(v_name);
      if v_found=1 then update public.staff_members set member_id=v_member,active=true where id=v_staff;
      else
        v_staff:=gen_random_uuid();
        insert into public.staff_members(id,business_id,member_id,display_name) values(v_staff,p_business_id,v_member,v_name);
        insert into public.staff_services(business_id,staff_member_id,service_id)
          select p_business_id,v_staff,s.id from public.services s where s.business_id=p_business_id and s.active and s.deleted_at is null;
      end if;
    end if;
  end if;
  perform app.platform_audit(p_business_id,'platform.access','user',p_user_id,jsonb_build_object('role',p_role));
  return jsonb_build_object('id',v_member);
end; $$;

------------------------------------------------------------------------------
-- 2. Calendar: one column per professional.
------------------------------------------------------------------------------
-- Same precedence as the booking engine: closure, own day, shop day, weekly hours.
create function app.day_intervals(p_business_id uuid,p_staff_id uuid,p_date date)
returns jsonb language sql stable set search_path='' as $$
  with e as (select staff_member_id,kind,intervals from public.schedule_exceptions
    where business_id=p_business_id and local_date=p_date and deleted_at is null
      and (staff_member_id is null or staff_member_id=p_staff_id))
  select case when exists(select 1 from e where kind='closed') then '[]'::jsonb
    else coalesce((select intervals from e where staff_member_id is not null),(select intervals from e where staff_member_id is null),
      (select jsonb_agg(jsonb_build_object('start_minute',h.start_minute,'end_minute',h.end_minute) order by h.start_minute)
        from public.working_hours h where h.business_id=p_business_id and h.weekday=extract(isodow from p_date)
        and h.plan_id=(select p.id from public.staff_working_plans p where p.business_id=p_business_id and p.staff_member_id=p_staff_id
          and p.superseded_at is null and p.effective_from<=p_date order by p.effective_from desc limit 1)),'[]'::jsonb) end;
$$;

create function app.inside_hours(p_business_id uuid,p_staff_id uuid,p_start timestamptz,p_end timestamptz)
returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from public.businesses b
      cross join lateral (select (p_start at time zone b.timezone)::date as d) x
      cross join lateral jsonb_array_elements(app.day_intervals(p_business_id,p_staff_id,x.d)) i
      where b.id=p_business_id
        and x.d::timestamp+make_interval(mins=>(i->>'start_minute')::integer)<=p_start at time zone b.timezone
        and x.d::timestamp+make_interval(mins=>(i->>'end_minute')::integer)>=p_end at time zone b.timezone)
    and not exists(select 1 from public.time_blocks t where t.business_id=p_business_id and t.deleted_at is null
      and (t.staff_member_id is null or t.staff_member_id=p_staff_id) and t.starts_at<p_end and t.ends_at>p_start);
$$;

-- Owner/admin: anyone. Barber: only their own active profile.
create function app.require_calendar_staff(p_business_id uuid,p_staff_id uuid)
returns public.business_members language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members;
begin
  v_actor:=app.require_schedule_staff(p_business_id,p_staff_id);
  if not exists(select 1 from public.staff_members where business_id=p_business_id and id=p_staff_id and active) then
    raise exception 'STAFF_INACTIVE' using errcode='PT409'; end if;
  return v_actor;
end; $$;

create function api.calendar(p_business_id uuid,p_from text default null,p_days integer default 1)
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
        'late_minutes',case when k.arrived_at is not null then greatest(0,floor(extract(epoch from k.arrived_at-k.scheduled_start_at)/60))::integer end)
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

create function app.can_use_customer(p_actor public.business_members,p_customer_id uuid)
returns boolean language sql stable set search_path='' as $$
  -- Barbers only reach people they have already been booked with.
  select p_actor.role<>'barber' or exists(select 1 from public.appointments a
    join public.staff_members s on s.business_id=a.business_id and s.id=a.staff_member_id
    where a.business_id=p_actor.business_id and a.customer_id=p_customer_id and s.member_id=p_actor.id);
$$;

create function api.calendar_customers(p_business_id uuid,p_query text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members; v_text text:=lower(app.customer_text(p_query,120)); v_digits text;
begin
  v_actor:=app.require_member(p_business_id,false);
  if v_text is null or length(v_text)<2 then return '[]'; end if;
  v_digits:=regexp_replace(v_text,'[^0-9]','','g');
  return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name',x.full_name,'phone',x.phone_raw)) from (
    select c.id,c.full_name,c.phone_raw from public.customers c
    where c.business_id=p_business_id and c.deleted_at is null
      and (position(v_text in c.name_search)>0 or (length(v_digits)>=4 and position(v_digits in c.phone_search_digits)>0))
      and app.can_use_customer(v_actor,c.id)
    order by position(v_text in c.name_search)<>1,c.name_search,c.id limit 8) x),'[]');
end; $$;

-- Private to the database: every caller authorizes the professional first.
create or replace function app.apply_appointment_change(p_business_id uuid,p_action text,p_id uuid,p_customer uuid,p_staff uuid,p_service uuid,p_start timestamptz,p_reason text,p_actor_user uuid,p_actor_member uuid,p_attempt uuid) returns jsonb language plpgsql volatile set search_path='' as $$
declare v_old public.appointments;v_new public.appointments;v_service public.services;v_link public.staff_services;v_actor public.business_members;v_result jsonb;v_before jsonb;v_event uuid;v_event_type text;v_generation integer;v_trace uuid:=app.current_request_id();
begin
 if p_attempt is null then
  v_actor:=app.require_member(p_business_id,false);if v_actor.id is distinct from p_actor_member or auth.uid() is distinct from p_actor_user then raise exception 'FORBIDDEN' using errcode='PT403';end if;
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
  if p_action='reschedule' then update public.appointments set starts_at=p_start,staff_member_id=p_staff where business_id=p_business_id and id=p_id returning * into v_new;v_event_type:='rescheduled';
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

-- The professional may change (moving a card to another column); price and duration stay frozen.
create or replace function app.guard_appointment() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'IMMUTABLE_APPOINTMENT' using errcode='PT409';end if;
 if tg_op='UPDATE' then
  if (new.id,new.business_id,new.customer_id,new.service_id,new.created_at,new.created_by,new.creator_type,new.creator_attempt_id,new.service_name_snapshot,new.price_cents_snapshot,new.currency,new.duration_minutes_snapshot,new.buffer_minutes_snapshot) is distinct from (old.id,old.business_id,old.customer_id,old.service_id,old.created_at,old.created_by,old.creator_type,old.creator_attempt_id,old.service_name_snapshot,old.price_cents_snapshot,old.currency,old.duration_minutes_snapshot,old.buffer_minutes_snapshot) then raise exception 'IMMUTABLE_SNAPSHOT' using errcode='PT409';end if;
  if old.status='cancelled' then raise exception 'IMMUTABLE_APPOINTMENT' using errcode='PT409';end if;
 end if;
 new.ends_at:=((new.starts_at at time zone 'UTC')+make_interval(mins=>new.duration_minutes_snapshot)) at time zone 'UTC';
 new.blocked_until:=((new.ends_at at time zone 'UTC')+make_interval(mins=>new.buffer_minutes_snapshot)) at time zone 'UTC';
 if new.status='cancelled' then new.cancelled_at:=clock_timestamp();else new.cancelled_at:=null;end if;return new;
end;$$;

create function app.calendar_start(p_business_id uuid,p_date text,p_minute integer)
returns timestamptz language plpgsql stable set search_path='' as $$
declare v_zone text; v_date date:=app.schedule_date(p_date); v_start timestamptz;
begin
  if p_minute is null or p_minute not between 0 and 1439 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  select timezone into v_zone from public.businesses where id=p_business_id;
  if v_date<(clock_timestamp() at time zone v_zone)::date then raise exception 'PAST_DATE' using errcode='PT409'; end if;
  v_start:=app.schedule_instant(v_date,p_minute,v_zone);
  if v_start is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  return v_start;
end; $$;

-- One call: pick a slot, write a name, done. p_id makes a double tap harmless.
create function api.calendar_book(p_business_id uuid,p_id uuid,p_staff_id uuid,p_service_id uuid,p_date text,p_minute integer,
  p_customer_id uuid,p_customer_name text,p_customer_phone text,p_outside_hours boolean default false)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members; v_start timestamptz; v_minutes integer; v_customer uuid; v_name text; v_phone text; v_constraint text;
begin
  perform app.require_calendar_staff(p_business_id,p_staff_id);
  perform 1 from public.businesses where id=p_business_id for update;
  v_actor:=app.require_calendar_staff(p_business_id,p_staff_id);
  if p_id is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if exists(select 1 from public.appointments where id=p_id and business_id=p_business_id and created_by=auth.uid()) then
    return jsonb_build_object('id',p_id); end if;
  select coalesce(l.duration_override_minutes,v.duration_minutes) into v_minutes from public.staff_services l
    join public.services v on v.business_id=l.business_id and v.id=l.service_id
    where l.business_id=p_business_id and l.staff_member_id=p_staff_id and l.service_id=p_service_id and v.active and v.deleted_at is null;
  if v_minutes is null then raise exception 'SERVICE_NOT_AVAILABLE' using errcode='PT409'; end if;
  v_start:=app.calendar_start(p_business_id,p_date,p_minute);
  if not coalesce(p_outside_hours,false) and not app.inside_hours(p_business_id,p_staff_id,v_start,v_start+make_interval(mins=>v_minutes)) then
    raise exception 'OUTSIDE_HOURS' using errcode='PT409'; end if;
  if p_customer_id is not null then
    select c.id into v_customer from public.customers c where c.business_id=p_business_id and c.id=p_customer_id
      and c.deleted_at is null and app.can_use_customer(v_actor,c.id);
    if v_customer is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  else
    v_name:=app.customer_text(p_customer_name,120); v_phone:=app.customer_text(p_customer_phone,64);
    if v_name is null then raise exception 'CUSTOMER_REQUIRED' using errcode='PT400'; end if;
    -- Same name and same phone is the same person: no duplicated records.
    if v_phone is not null then
      select c.id into v_customer from public.customers c where c.business_id=p_business_id and c.deleted_at is null
        and c.name_search=lower(v_name) and c.phone_search_digits=translate(v_phone,'+ ().-','') order by c.created_at limit 1;
    end if;
    if v_customer is null then
      v_customer:=gen_random_uuid();
      insert into public.customers(id,business_id,full_name,phone_raw,phone_status) values(v_customer,p_business_id,v_name,v_phone,'missing');
    end if;
  end if;
  perform app.apply_appointment_change(p_business_id,'create',p_id,v_customer,p_staff_id,p_service_id,v_start,null,auth.uid(),v_actor.id,null);
  return jsonb_build_object('id',p_id);
exception when exclusion_violation then
  get stacked diagnostics v_constraint=constraint_name;
  if v_constraint='appointment_occupancy_no_overlap' then raise exception 'SLOT_TAKEN' using errcode='PT409'; end if;
  raise;
end; $$;

create function app.lock_calendar_appointment(p_business_id uuid,p_id uuid)
returns public.appointments language plpgsql volatile set search_path='' as $$
declare v public.appointments; v_zone text;
begin
  perform app.require_attendance_appointment(p_business_id,p_id);
  perform 1 from public.businesses where id=p_business_id for update;
  perform app.require_attendance_appointment(p_business_id,p_id);
  select * into v from public.appointments where business_id=p_business_id and id=p_id for update;
  select timezone into v_zone from public.businesses where id=p_business_id;
  if v.status<>'confirmed' or (v.starts_at at time zone v_zone)::date<(clock_timestamp() at time zone v_zone)::date then
    raise exception 'APPOINTMENT_STATE_CONFLICT' using errcode='PT409'; end if;
  if exists(select 1 from app.appointment_attendance where business_id=p_business_id and appointment_id=p_id and status<>'unmarked') then
    raise exception 'ALREADY_MARKED' using errcode='PT409'; end if;
  return v;
end; $$;

create function api.calendar_move(p_business_id uuid,p_id uuid,p_staff_id uuid,p_date text,p_minute integer,p_outside_hours boolean default false)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v public.appointments; v_actor public.business_members; v_start timestamptz; v_constraint text;
begin
  v:=app.lock_calendar_appointment(p_business_id,p_id);
  v_actor:=app.require_calendar_staff(p_business_id,p_staff_id);
  v_start:=app.calendar_start(p_business_id,p_date,p_minute);
  if v.starts_at=v_start and v.staff_member_id=p_staff_id then return jsonb_build_object('id',p_id); end if;
  if not coalesce(p_outside_hours,false) and not app.inside_hours(p_business_id,p_staff_id,v_start,v_start+make_interval(mins=>v.duration_minutes_snapshot)) then
    raise exception 'OUTSIDE_HOURS' using errcode='PT409'; end if;
  perform app.apply_appointment_change(p_business_id,'reschedule',p_id,v.customer_id,p_staff_id,v.service_id,v_start,null,auth.uid(),v_actor.id,null);
  return jsonb_build_object('id',p_id);
exception when exclusion_violation then
  get stacked diagnostics v_constraint=constraint_name;
  if v_constraint='appointment_occupancy_no_overlap' then raise exception 'SLOT_TAKEN' using errcode='PT409'; end if;
  raise;
end; $$;

create function api.calendar_cancel(p_business_id uuid,p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v public.appointments; v_actor public.business_members;
begin
  v:=app.lock_calendar_appointment(p_business_id,p_id);
  v_actor:=app.require_member(p_business_id,false);
  perform app.apply_appointment_change(p_business_id,'cancel',p_id,v.customer_id,v.staff_member_id,v.service_id,null,null,auth.uid(),v_actor.id,null);
  return jsonb_build_object('id',p_id);
end; $$;

-- Attended / absent / undo. The moment is always stored; minutes late derive from it.
create function api.mark_visit(p_business_id uuid,p_id uuid,p_visit text,p_arrived_at timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_current app.appointment_attendance; v_version integer; v_starts timestamptz; v_future boolean; v_status text;
begin
  perform app.require_attendance_appointment(p_business_id,p_id);
  v_status:=case p_visit when 'attended' then 'arrived' when 'absent' then 'absent' when 'pending' then 'unmarked' end;
  if v_status is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  perform 1 from public.businesses where id=p_business_id for update;
  select a.version,a.starts_at,(a.starts_at at time zone b.timezone)::date>(clock_timestamp() at time zone b.timezone)::date
    into v_version,v_starts,v_future
    from public.appointments a join public.businesses b on b.id=a.business_id where a.business_id=p_business_id and a.id=p_id;
  if v_future and v_status<>'unmarked' then raise exception 'ATTENDANCE_NOT_STARTED' using errcode='PT409'; end if;
  if p_arrived_at is not null and abs(extract(epoch from p_arrived_at-v_starts))>86400 then
    raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  select * into v_current from app.appointment_attendance where business_id=p_business_id and appointment_id=p_id;
  if coalesce(v_current.status,'unmarked')=v_status and p_arrived_at is null then return app.attendance_projection(p_business_id,p_id); end if;
  perform api.mark_attendance(p_business_id,p_id,v_status,gen_random_uuid(),coalesce(v_current.version,0),v_version,p_arrived_at,
    case when v_current.version is not null then 'Corrección desde la agenda' end);
  return app.attendance_projection(p_business_id,p_id);
end; $$;

-- Someone walks in: booked from this minute and marked as present, no name needed.
create function api.calendar_walk_in(p_business_id uuid,p_id uuid,p_staff_id uuid,p_service_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members; v_customer uuid; v_constraint text;
begin
  perform app.require_calendar_staff(p_business_id,p_staff_id);
  perform 1 from public.businesses where id=p_business_id for update;
  v_actor:=app.require_calendar_staff(p_business_id,p_staff_id);
  if p_id is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if exists(select 1 from public.appointments where id=p_id and business_id=p_business_id and created_by=auth.uid()) then
    return jsonb_build_object('id',p_id); end if;
  if not exists(select 1 from public.staff_services l join public.services v on v.business_id=l.business_id and v.id=l.service_id
    where l.business_id=p_business_id and l.staff_member_id=p_staff_id and l.service_id=p_service_id and v.active and v.deleted_at is null) then
    raise exception 'SERVICE_NOT_AVAILABLE' using errcode='PT409'; end if;
  -- One shared record per shop: walk-ins do not fill the customer list.
  select c.id into v_customer from public.customers c where c.business_id=p_business_id and c.deleted_at is null
    and c.name_search='cliente sin turno' and c.phone_raw is null order by c.created_at limit 1;
  if v_customer is null then
    v_customer:=gen_random_uuid();
    insert into public.customers(id,business_id,full_name,phone_raw,phone_status) values(v_customer,p_business_id,'Cliente sin turno',null,'missing');
  end if;
  perform app.apply_appointment_change(p_business_id,'create',p_id,v_customer,p_staff_id,p_service_id,date_trunc('minute',clock_timestamp()),null,auth.uid(),v_actor.id,null);
  perform api.mark_visit(p_business_id,p_id,'attended',null);
  return jsonb_build_object('id',p_id);
exception when exclusion_violation then
  get stacked diagnostics v_constraint=constraint_name;
  if v_constraint='appointment_occupancy_no_overlap' then raise exception 'WALK_IN_BUSY' using errcode='PT409'; end if;
  raise;
end; $$;

-- A new service is offered by the whole team unless the admin says otherwise.
create function api.assign_service_to_team(p_business_id uuid,p_service_id uuid)
returns integer language plpgsql volatile security definer set search_path='' as $$
declare v_count integer;
begin
  perform app.lock_managed_business(p_business_id);
  if not exists(select 1 from public.services where business_id=p_business_id and id=p_service_id and deleted_at is null) then
    raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  with added as (insert into public.staff_services(business_id,staff_member_id,service_id)
    select p_business_id,s.id,p_service_id from public.staff_members s
    where s.business_id=p_business_id and s.active and s.deleted_at is null
    on conflict do nothing returning staff_member_id)
  -- Touching the profile invalidates forms opened before this change.
  update public.staff_members s set updated_at=s.updated_at from added where s.business_id=p_business_id and s.id=added.staff_member_id;
  get diagnostics v_count=row_count;
  return v_count;
end; $$;

------------------------------------------------------------------------------
-- 3. Working hours: barbers propose, the shop approves.
------------------------------------------------------------------------------
create table app.hours_requests(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  staff_member_id uuid not null,
  kind text not null check(kind in ('week','day','day_clear','block','unblock')),
  data jsonb not null,
  status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default clock_timestamp(),
  decided_by uuid references public.users(id),
  decided_at timestamptz,
  check((status='pending')=(decided_at is null)),
  foreign key(business_id,staff_member_id) references public.staff_members(business_id,id)
);
create index hours_requests_pending on app.hours_requests(business_id,created_at) where status='pending';
create index hours_requests_staff on app.hours_requests(business_id,staff_member_id,created_at desc);
alter table app.hours_requests enable row level security;
alter table app.hours_requests force row level security;
revoke all on app.hours_requests from public,anon,authenticated,app_server,service_role;

-- barber_can_edit_availability existed but was never enforced. false = needs approval.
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
  if v_actor.role = 'barber' and not exists (
    select 1 from public.business_settings where business_id=p_business_id and barber_can_edit_availability
  ) then raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  return v_actor;
end; $$;

create function app.hours_payload(p_kind text,p_data jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare v jsonb;
begin
  if jsonb_typeof(p_data) is distinct from 'object' or p_kind is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  case p_kind
    when 'week' then v:=jsonb_build_object('intervals',app.schedule_intervals(p_data->'intervals',true));
    when 'day' then v:=jsonb_build_object('date',app.schedule_date(p_data->>'date'),'intervals',app.schedule_intervals(p_data->'intervals',false));
    when 'day_clear' then v:=jsonb_build_object('date',app.schedule_date(p_data->>'date'));
    when 'block' then
      v:=jsonb_build_object('date',app.schedule_date(p_data->>'date'),'start_minute',app.catalog_integer(p_data,'start_minute',0,1439),
        'end_minute',app.catalog_integer(p_data,'end_minute',1,1440));
      if (v->>'start_minute')::integer>=(v->>'end_minute')::integer then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    when 'unblock' then
      v:=jsonb_build_object('id',(p_data->>'id')::uuid);
      if v->>'id' is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    else raise exception 'VALIDATION_ERROR' using errcode='PT400';
  end case;
  return v;
exception when invalid_text_representation then raise exception 'VALIDATION_ERROR' using errcode='PT400';
end; $$;

-- Existing appointments never block a change: the answer says how many stay outside.
create function app.apply_hours(p_business_id uuid,p_staff_id uuid,p_kind text,p_data jsonb)
returns integer language plpgsql volatile set search_path='' as $$
declare v_zone text; v_today date; v_date date; v_plan uuid:=gen_random_uuid(); v_count integer; v_start timestamptz; v_end timestamptz;
begin
  select timezone,(clock_timestamp() at time zone timezone)::date into v_zone,v_today from public.businesses where id=p_business_id;
  if p_data ? 'date' then
    v_date:=(p_data->>'date')::date;
    if v_date<v_today then raise exception 'PAST_DATE' using errcode='PT409'; end if;
  end if;
  if p_kind='week' then
    if p_staff_id is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    update public.staff_working_plans set superseded_at=clock_timestamp()
      where business_id=p_business_id and staff_member_id=p_staff_id and effective_from>=v_today and superseded_at is null;
    insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values(v_plan,p_business_id,p_staff_id,v_today,auth.uid());
    insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute)
      select p_business_id,v_plan,n::integer,(i->>'weekday')::smallint,(i->>'start_minute')::smallint,(i->>'end_minute')::smallint
      from jsonb_array_elements(p_data->'intervals') with ordinality a(i,n);
  elsif p_kind in ('day','day_clear') then
    update public.schedule_exceptions set deleted_at=clock_timestamp(),updated_at=clock_timestamp()
      where business_id=p_business_id and staff_member_id is not distinct from p_staff_id and local_date=v_date and deleted_at is null;
    if p_kind='day' then
      insert into public.schedule_exceptions(id,business_id,staff_member_id,local_date,kind,intervals)
        values(gen_random_uuid(),p_business_id,p_staff_id,v_date,case when p_data->'intervals'='[]' then 'closed' else 'custom_hours' end,p_data->'intervals');
    end if;
  elsif p_kind='block' then
    v_start:=app.schedule_instant(v_date,(p_data->>'start_minute')::integer,v_zone);
    v_end:=app.schedule_instant(v_date,(p_data->>'end_minute')::integer,v_zone);
    if v_start is null or v_end is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    insert into public.time_blocks(id,business_id,staff_member_id,starts_at,ends_at,kind) values(gen_random_uuid(),p_business_id,p_staff_id,v_start,v_end,'manual');
  elsif p_kind='unblock' then
    update public.time_blocks set deleted_at=clock_timestamp(),updated_at=clock_timestamp()
      where business_id=p_business_id and id=(p_data->>'id')::uuid and staff_member_id is not distinct from p_staff_id and deleted_at is null;
    if not found then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  end if;
  -- Online quotes issued with the previous hours stop being valid.
  if p_staff_id is not null then update public.staff_members set updated_at=updated_at where business_id=p_business_id and id=p_staff_id;
  else
    insert into app.calendar_controls(id,business_id,version) values(p_business_id,p_business_id,2)
      on conflict (id) do update set updated_at=excluded.updated_at;
  end if;
  select count(*)::integer into v_count from public.appointments a where a.business_id=p_business_id and a.status='confirmed'
    and a.starts_at>clock_timestamp() and (p_staff_id is null or a.staff_member_id=p_staff_id)
    and not app.inside_hours(p_business_id,a.staff_member_id,a.starts_at,a.ends_at);
  insert into public.audit_logs(business_id,actor_type,actor_user_id,action,entity_type,entity_id,after_data,request_id)
    values(p_business_id,'user',auth.uid(),'hours.'||p_kind,'schedule',p_staff_id,p_data,app.current_request_id());
  return v_count;
end; $$;

create function app.require_hours_actor(p_business_id uuid,p_staff_id uuid)
returns public.business_members language plpgsql stable security definer set search_path='' as $$
begin
  if p_staff_id is null then return app.require_member(p_business_id,true); end if;
  return app.require_calendar_staff(p_business_id,p_staff_id);
end; $$;

-- p_staff_id null = the whole shop (owner/admin only): holidays and closures.
create function api.save_hours(p_business_id uuid,p_staff_id uuid,p_kind text,p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members; v_data jsonb;
begin
  perform app.require_hours_actor(p_business_id,p_staff_id);
  v_data:=app.hours_payload(p_kind,p_data);
  perform 1 from public.businesses where id=p_business_id for update;
  v_actor:=app.require_hours_actor(p_business_id,p_staff_id);
  if v_actor.role='barber' and not exists(select 1 from public.business_settings where business_id=p_business_id and barber_can_edit_availability) then
    if v_data ? 'date' and (v_data->>'date')::date<(select (clock_timestamp() at time zone timezone)::date from public.businesses where id=p_business_id) then
      raise exception 'PAST_DATE' using errcode='PT409'; end if;
    if p_kind='unblock' and not exists(select 1 from public.time_blocks where business_id=p_business_id and staff_member_id=p_staff_id and id=(v_data->>'id')::uuid and deleted_at is null) then
      raise exception 'NOT_FOUND' using errcode='PT404'; end if;
    -- A newer request for the same thing replaces the one still waiting.
    update app.hours_requests set status='cancelled',decided_by=auth.uid(),decided_at=clock_timestamp()
      where business_id=p_business_id and staff_member_id=p_staff_id and status='pending'
        and ((p_kind='week' and kind='week')
          or (p_kind in ('day','day_clear') and kind in ('day','day_clear') and data->>'date'=v_data->>'date')
          or (kind=p_kind and data=v_data));
    if (select count(*) from app.hours_requests where business_id=p_business_id and staff_member_id=p_staff_id and status='pending')>=30 then
      raise exception 'TOO_MANY_REQUESTS' using errcode='PT409'; end if;
    insert into app.hours_requests(business_id,staff_member_id,kind,data,created_by) values(p_business_id,p_staff_id,p_kind,v_data,auth.uid());
    return jsonb_build_object('status','pending','outside',0);
  end if;
  return jsonb_build_object('status','applied','outside',app.apply_hours(p_business_id,p_staff_id,p_kind,v_data));
end; $$;

create function api.decide_hours(p_business_id uuid,p_request_id uuid,p_approve boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members; v app.hours_requests; v_outside integer:=0;
begin
  perform app.require_member(p_business_id,false);
  perform 1 from public.businesses where id=p_business_id for update;
  v_actor:=app.require_member(p_business_id,false);
  if p_approve is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  select * into v from app.hours_requests where business_id=p_business_id and id=p_request_id for update;
  if v.id is null or (v_actor.role='barber' and v.created_by<>auth.uid()) then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  if v_actor.role='barber' and p_approve then raise exception 'FORBIDDEN' using errcode='PT403'; end if;
  if v.status<>'pending' then raise exception 'ALREADY_DECIDED' using errcode='PT409'; end if;
  if p_approve then v_outside:=app.apply_hours(p_business_id,v.staff_member_id,v.kind,v.data); end if;
  update app.hours_requests set status=case when p_approve then 'approved' when v_actor.role='barber' then 'cancelled' else 'rejected' end,
    decided_by=auth.uid(),decided_at=clock_timestamp() where id=v.id;
  return jsonb_build_object('status',case when p_approve then 'applied' else 'discarded' end,'outside',v_outside);
end; $$;

create function api.set_hours_approval(p_business_id uuid,p_required boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.lock_managed_business(p_business_id);
  if p_required is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  update public.business_settings set barber_can_edit_availability=not p_required where business_id=p_business_id;
  return jsonb_build_object('required',p_required);
end; $$;

create function api.pending_hours_count(p_business_id uuid)
returns integer language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members;
begin
  v_actor:=app.require_member(p_business_id,false);
  return (select count(*)::integer from app.hours_requests r where r.business_id=p_business_id and r.status='pending'
    and (v_actor.role<>'barber' or r.created_by=auth.uid()));
end; $$;

create function api.hours_overview(p_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members; v_zone text; v_today date;
begin
  v_actor:=app.require_member(p_business_id,false);
  select timezone,(clock_timestamp() at time zone timezone)::date into v_zone,v_today from public.businesses where id=p_business_id;
  return (
    with team as materialized (select * from public.staff_members s where s.business_id=p_business_id and s.active and s.deleted_at is null
      and (v_actor.role<>'barber' or s.member_id=v_actor.id))
    select jsonb_build_object('today',v_today,'can_manage',v_actor.role<>'barber',
      'approval_required',not coalesce((select barber_can_edit_availability from public.business_settings where business_id=p_business_id),false),
      'staff',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.display_name,
        'week',coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'start_minute',h.start_minute,'end_minute',h.end_minute) order by h.weekday,h.start_minute)
          from public.working_hours h where h.business_id=p_business_id and h.plan_id=(select p.id from public.staff_working_plans p
            where p.business_id=p_business_id and p.staff_member_id=t.id and p.superseded_at is null and p.effective_from<=v_today
            order by p.effective_from desc limit 1)),'[]')) order by t.sort_order,lower(t.display_name),t.id) from team t),'[]'),
      'days',coalesce((select jsonb_agg(jsonb_build_object('staff_id',e.staff_member_id,'date',e.local_date,'intervals',e.intervals) order by e.local_date)
        from public.schedule_exceptions e where e.business_id=p_business_id and e.deleted_at is null and e.local_date>=v_today
        and (e.staff_member_id is null or e.staff_member_id in (select id from team))),'[]'),
      'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'staff_id',b.staff_member_id,
        'start',to_char(b.starts_at at time zone v_zone,'YYYY-MM-DD"T"HH24:MI'),'end',to_char(b.ends_at at time zone v_zone,'YYYY-MM-DD"T"HH24:MI')) order by b.starts_at)
        from public.time_blocks b where b.business_id=p_business_id and b.deleted_at is null and b.ends_at>clock_timestamp()
        and (b.staff_member_id is null or b.staff_member_id in (select id from team))),'[]'),
      'requests',coalesce((select jsonb_agg(to_jsonb(x) order by x.status<>'pending',x.created_at desc) from (
        select r.id,r.staff_member_id as staff_id,t.display_name as staff_name,r.kind,r.data,r.status,r.created_at,
          (select to_char(b.starts_at at time zone v_zone,'YYYY-MM-DD"T"HH24:MI') from public.time_blocks b
            where r.kind='unblock' and b.business_id=p_business_id and b.id=(r.data->>'id')::uuid) as block_start
        from app.hours_requests r join team t on t.id=r.staff_member_id
        where r.business_id=p_business_id and (r.status='pending' or (r.status in ('approved','rejected') and r.decided_at>clock_timestamp()-interval '14 days'))
        order by r.status<>'pending',r.created_at desc limit 60) x),'[]'))
  );
end; $$;

------------------------------------------------------------------------------
-- 4. Grants: only session RPCs are callable.
------------------------------------------------------------------------------
revoke all on function app.require_platform_admin(),app.ensure_platform_memberships(),app.guard_member_access(),
  app.platform_audit(uuid,text,text,uuid,jsonb),app.day_intervals(uuid,uuid,date),app.inside_hours(uuid,uuid,timestamptz,timestamptz),
  app.require_calendar_staff(uuid,uuid),app.can_use_customer(public.business_members,uuid),app.calendar_start(uuid,text,integer),
  app.lock_calendar_appointment(uuid,uuid),app.hours_payload(text,jsonb),app.apply_hours(uuid,uuid,text,jsonb),app.require_hours_actor(uuid,uuid),
  api.platform_overview(),api.platform_save_business(uuid,text,text,text),api.platform_save_user(uuid,text,boolean),api.platform_set_public(uuid,boolean),
  api.platform_set_access(uuid,uuid,text),api.calendar(uuid,text,integer),api.calendar_customers(uuid,text),
  api.calendar_book(uuid,uuid,uuid,uuid,text,integer,uuid,text,text,boolean),api.calendar_move(uuid,uuid,uuid,text,integer,boolean),
  api.calendar_cancel(uuid,uuid),api.calendar_walk_in(uuid,uuid,uuid,uuid),api.assign_service_to_team(uuid,uuid),api.mark_visit(uuid,uuid,text,timestamptz),api.save_hours(uuid,uuid,text,jsonb),
  api.decide_hours(uuid,uuid,boolean),api.set_hours_approval(uuid,boolean),api.pending_hours_count(uuid),api.hours_overview(uuid)
  from public,anon,authenticated,service_role,app_server;
grant execute on function
  api.platform_overview(),api.platform_save_business(uuid,text,text,text),api.platform_save_user(uuid,text,boolean),api.platform_set_public(uuid,boolean),
  api.platform_set_access(uuid,uuid,text),api.calendar(uuid,text,integer),api.calendar_customers(uuid,text),
  api.calendar_book(uuid,uuid,uuid,uuid,text,integer,uuid,text,text,boolean),api.calendar_move(uuid,uuid,uuid,text,integer,boolean),
  api.calendar_cancel(uuid,uuid),api.calendar_walk_in(uuid,uuid,uuid,uuid),api.assign_service_to_team(uuid,uuid),api.mark_visit(uuid,uuid,text,timestamptz),api.save_hours(uuid,uuid,text,jsonb),
  api.decide_hours(uuid,uuid,boolean),api.set_hours_approval(uuid,boolean),api.pending_hours_count(uuid),api.hours_overview(uuid)
  to authenticated;
