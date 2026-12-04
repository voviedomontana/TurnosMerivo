-- MVP own-hours: preserve the existing scheduling engine and authorization ceiling.
create function app.require_schedule_writer(p_business_id uuid, p_staff_id uuid)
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

create function app.lock_schedule_business(p_business_id uuid, p_staff_id uuid)
returns public.business_members language plpgsql volatile security definer set search_path='' as $$
begin
  perform app.require_schedule_writer(p_business_id, p_staff_id);
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'VALIDATION_ERROR' using errcode='PT400';
  end if;
  perform 1 from public.businesses where id=p_business_id for update;
  return app.require_schedule_writer(p_business_id, p_staff_id);
end; $$;
revoke all on function app.require_schedule_writer(uuid,uuid), app.lock_schedule_business(uuid,uuid)
  from public, anon, authenticated, service_role, app_server;


-- Existing writer differs only in its two authorization calls.
create or replace function api.write_schedule(p_business_id uuid,p_staff_id uuid,p_kind text,p_id uuid,p_action text,p_data jsonb,p_key uuid,p_expected integer) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members;v_previous app.schedule_requests;v_payload jsonb;v_hash bytea;v_operation text;v_version integer;v_date date;v_today date;v_zone text;v_start timestamptz;v_end timestamptz;v_existing_staff uuid;v_exists boolean;v_deleted timestamptz;v_result jsonb;v_reason text;v_trace uuid:=app.current_request_id();
begin
 v_actor:=app.require_schedule_writer(p_business_id,p_staff_id);
 if p_id is null or p_key is null or p_kind is null or p_kind not in ('plan','exception','block') or p_action is null or p_action not in ('save','archive') or (p_kind='plan' and (p_staff_id is null or p_action<>'save')) or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 if p_action='archive' then
  if p_data<>'{}' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;v_payload:='{}';
 elsif p_kind='plan' then
  if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('effective_from','intervals')) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  v_payload:=jsonb_build_object('effective_from',app.schedule_date(p_data->>'effective_from'),'intervals',app.schedule_intervals(p_data->'intervals',true));
 else
  if jsonb_typeof(p_data->'kind') is distinct from 'string' or (p_data ? 'reason' and jsonb_typeof(p_data->'reason') not in ('string','null')) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  v_reason:=app.schedule_reason(p_data->>'reason');
  if p_kind='exception' then
   if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('date','kind','intervals','reason')) or p_data->>'kind' not in ('closed','custom_hours') then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   v_payload:=jsonb_build_object('date',app.schedule_date(p_data->>'date'),'kind',p_data->>'kind','intervals',app.schedule_intervals(p_data->'intervals',false),'reason',v_reason);
   if (v_payload->>'kind'='closed' and v_payload->'intervals'<>'[]') or (v_payload->>'kind'='custom_hours' and v_payload->'intervals'='[]') then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  else
   if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('start_date','start_minute','end_date','end_minute','kind','reason')) or p_data->>'kind' not in ('manual','vacation','other') then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   v_payload:=jsonb_build_object('start_date',app.schedule_date(p_data->>'start_date'),'start_minute',app.catalog_integer(p_data,'start_minute',0,1439),'end_date',app.schedule_date(p_data->>'end_date'),'end_minute',app.catalog_integer(p_data,'end_minute',0,1440),'kind',p_data->>'kind','reason',v_reason);
  end if;
 end if;
 v_actor:=app.lock_schedule_business(p_business_id,p_staff_id);
 select timezone,(clock_timestamp() at time zone timezone)::date into v_zone,v_today from public.businesses where id=p_business_id;
 v_operation:=p_kind||'.'||p_action;v_hash:=extensions.digest(jsonb_build_array(1,p_business_id,auth.uid(),p_staff_id,p_kind,p_id,p_action,v_payload,p_expected)::text,'sha256');
 select r.* into v_previous from app.schedule_requests r where r.business_id=p_business_id and r.user_id=auth.uid() and r.operation=v_operation and r.key=p_key for update;
 if v_previous.key is not null and v_previous.created_at<=clock_timestamp()-interval '48 hours' then delete from app.schedule_requests where business_id=p_business_id and user_id=auth.uid() and operation=v_operation and key=p_key;v_previous:=null;end if;
 if p_staff_id is not null then
  select s.version into v_version from public.staff_members s where s.business_id=p_business_id and s.id=p_staff_id and s.deleted_at is null for update;
  if v_version is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 else
  select version into v_version from app.calendar_controls where business_id=p_business_id for update;v_version:=coalesce(v_version,1);
 end if;
 if v_previous.key is not null then
  if v_previous.request_hash<>v_hash then raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode='PT409';end if;return v_previous.result;
 end if;
 if p_expected is null then raise exception 'PRECONDITION_REQUIRED' using errcode='PT428';end if;
 if v_version<>p_expected then raise exception 'PRECONDITION_FAILED' using errcode='PT412';end if;
 if p_kind='plan' then
  if exists(select 1 from public.staff_working_plans where id=p_id) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409';end if;
  v_date:=(v_payload->>'effective_from')::date;if v_date<v_today then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  update public.staff_working_plans set superseded_at=clock_timestamp() where business_id=p_business_id and staff_member_id=p_staff_id and effective_from=v_date and superseded_at is null;
  insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values(p_id,p_business_id,p_staff_id,v_date,auth.uid());
  insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute) select p_business_id,p_id,n::integer,(i->>'weekday')::smallint,(i->>'start_minute')::smallint,(i->>'end_minute')::smallint from jsonb_array_elements(v_payload->'intervals') with ordinality a(i,n);
 else
  if p_kind='exception' then select staff_member_id,deleted_at,local_date into v_existing_staff,v_deleted,v_date from public.schedule_exceptions where business_id=p_business_id and id=p_id for update;
  else select staff_member_id,deleted_at,(starts_at at time zone v_zone)::date into v_existing_staff,v_deleted,v_date from public.time_blocks where business_id=p_business_id and id=p_id for update;end if;
  v_exists:=found;
  if v_exists and v_existing_staff is distinct from p_staff_id then raise exception 'NOT_FOUND' using errcode='PT404';end if;
  if v_exists and v_deleted is not null then raise exception 'RESOURCE_STATE_CONFLICT' using errcode='PT409';end if;
  if p_action='archive' then
   if not v_exists then raise exception 'NOT_FOUND' using errcode='PT404';end if;
   if v_date<v_today then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   if p_kind='exception' then update public.schedule_exceptions set deleted_at=clock_timestamp(),updated_at=clock_timestamp() where business_id=p_business_id and id=p_id;
   else update public.time_blocks set deleted_at=clock_timestamp(),updated_at=clock_timestamp() where business_id=p_business_id and id=p_id;end if;
  elsif p_kind='exception' then
   if v_exists and v_date<v_today then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   v_date:=(v_payload->>'date')::date;if v_date<v_today then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   if exists(select 1 from public.schedule_exceptions where business_id=p_business_id and staff_member_id is not distinct from p_staff_id and local_date=v_date and deleted_at is null and id<>p_id) then raise exception 'RESOURCE_STATE_CONFLICT' using errcode='PT409';end if;
   if v_exists then update public.schedule_exceptions set local_date=v_date,kind=v_payload->>'kind',intervals=v_payload->'intervals',reason=v_payload->>'reason',updated_at=clock_timestamp() where business_id=p_business_id and id=p_id;
   else insert into public.schedule_exceptions(id,business_id,staff_member_id,local_date,kind,intervals,reason) values(p_id,p_business_id,p_staff_id,v_date,v_payload->>'kind',v_payload->'intervals',v_payload->>'reason');end if;
  else
   if v_exists and exists(select 1 from public.time_blocks where business_id=p_business_id and id=p_id and starts_at<clock_timestamp()) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   v_start:=app.schedule_instant((v_payload->>'start_date')::date,(v_payload->>'start_minute')::integer,v_zone);v_end:=app.schedule_instant((v_payload->>'end_date')::date,(v_payload->>'end_minute')::integer,v_zone);
   if v_start is null or v_end is null or v_start<clock_timestamp() or v_end<=v_start then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   if v_exists and v_date<v_today then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
   if v_exists then update public.time_blocks set starts_at=v_start,ends_at=v_end,kind=v_payload->>'kind',reason=v_payload->>'reason',updated_at=clock_timestamp() where business_id=p_business_id and id=p_id;
   else insert into public.time_blocks(id,business_id,staff_member_id,starts_at,ends_at,kind,reason) values(p_id,p_business_id,p_staff_id,v_start,v_end,v_payload->>'kind',v_payload->>'reason');end if;
  end if;
 end if;
 perform app.assert_schedule_appointments(p_business_id,p_staff_id);
 if p_staff_id is not null then update public.staff_members set updated_at=updated_at where business_id=p_business_id and id=p_staff_id returning version into v_version;
 elsif exists(select 1 from app.calendar_controls where business_id=p_business_id) then update app.calendar_controls set updated_at=updated_at where business_id=p_business_id returning version into v_version;
 else insert into app.calendar_controls(id,business_id,version) values(p_business_id,p_business_id,2) returning version into v_version;end if;
 v_result:=jsonb_build_object('id',p_id,'staff_id',p_staff_id,'version',v_version,'kind',p_kind,'action',p_action);
 insert into public.audit_logs(business_id,actor_type,actor_user_id,action,entity_type,entity_id,after_data,request_id) values(p_business_id,'user',auth.uid(),'schedule.'||v_operation,'schedule',p_id,v_result,v_trace);
 insert into app.schedule_requests(business_id,user_id,operation,key,request_hash,result,origin_request_id) values(p_business_id,auth.uid(),v_operation,p_key,v_hash,v_result,v_trace);return v_result;
end;$$;

-- Existing reader adds explicit personal/global management flags.
create or replace function api.read_schedule(p_business_id uuid,p_staff_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members;v_staff public.staff_members;
begin
 v_actor:=app.require_schedule_staff(p_business_id,p_staff_id);
 select s.* into v_staff from public.staff_members s where s.business_id=p_business_id and s.id=p_staff_id;
 return jsonb_build_object('staff_id',p_staff_id,'staff_version',v_staff.version,'staff_name',v_staff.display_name,'can_manage',v_actor.role in ('owner','admin') or (v_actor.role='barber' and v_staff.active),'can_manage_global',v_actor.role in ('owner','admin'),
 'timezone',(select timezone from public.businesses where id=p_business_id),'today',(select (clock_timestamp() at time zone timezone)::date from public.businesses where id=p_business_id),
 'global_version',coalesce((select version from app.calendar_controls where business_id=p_business_id),1),
 'plans',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'effective_from',p.effective_from,'intervals',coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'start_minute',h.start_minute,'end_minute',h.end_minute) order by h.position) from public.working_hours h where h.business_id=p.business_id and h.plan_id=p.id),'[]')) order by p.effective_from) from public.staff_working_plans p where p.business_id=p_business_id and p.staff_member_id=p_staff_id and p.superseded_at is null),'[]'),
 'exceptions',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'staff_id',e.staff_member_id,'date',e.local_date,'kind',e.kind,'intervals',e.intervals)||case when v_actor.role in ('owner','admin') then jsonb_build_object('reason',e.reason) else '{}'::jsonb end order by e.local_date,e.id) from public.schedule_exceptions e where e.business_id=p_business_id and (e.staff_member_id is null or e.staff_member_id=p_staff_id) and e.deleted_at is null),'[]'),
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'staff_id',b.staff_member_id,'start',b.starts_at,'end',b.ends_at,'kind',b.kind)||case when v_actor.role in ('owner','admin') then jsonb_build_object('reason',b.reason) else '{}'::jsonb end order by b.starts_at,b.id) from public.time_blocks b where b.business_id=p_business_id and (b.staff_member_id is null or b.staff_member_id=p_staff_id) and b.deleted_at is null),'[]'));
end;$$;
