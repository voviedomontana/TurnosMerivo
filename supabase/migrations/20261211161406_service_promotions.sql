-- Service promotions: additive, no activation or production data changes.
alter table public.services
 add column promotion_price_cents integer,
 add column promotion_starts_at timestamptz,
 add column promotion_ends_at timestamptz,
 add constraint services_promotion_window check (
  (promotion_price_cents is null and promotion_starts_at is null and promotion_ends_at is null)
  or (promotion_price_cents is not null and promotion_starts_at is not null and promotion_ends_at is not null
   and promotion_price_cents>=0 and promotion_price_cents<price_cents
   and isfinite(promotion_starts_at) and isfinite(promotion_ends_at) and promotion_starts_at<promotion_ends_at));
alter table app.public_quotes add column quoted_price_cents integer check(quoted_price_cents>=0);

create function app.service_promotion_payload(p_data jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare v_price integer;v_start timestamptz;v_end timestamptz;
begin
 if not (p_data ?| array['promotion_price_cents','promotion_starts_at','promotion_ends_at']) then return '{}';end if;
 if not (p_data ?& array['promotion_price_cents','promotion_starts_at','promotion_ends_at']) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 if p_data->'promotion_price_cents'='null' and p_data->'promotion_starts_at'='null' and p_data->'promotion_ends_at'='null' then
  return jsonb_build_object('promotion_price_cents',null,'promotion_starts_at',null,'promotion_ends_at',null);
 end if;
 v_price:=app.catalog_integer(p_data,'promotion_price_cents',0,2147483647);
 if jsonb_typeof(p_data->'promotion_starts_at') is distinct from 'string' or jsonb_typeof(p_data->'promotion_ends_at') is distinct from 'string'
  or p_data->>'promotion_starts_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$'
  or p_data->>'promotion_ends_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 v_start:=(p_data->>'promotion_starts_at')::timestamptz;v_end:=(p_data->>'promotion_ends_at')::timestamptz;
 if not isfinite(v_start) or not isfinite(v_end) or v_start>=v_end or v_price>=app.catalog_integer(p_data,'price_cents',0,2147483647) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 return jsonb_build_object('promotion_price_cents',v_price,
  'promotion_starts_at',to_char(v_start at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'promotion_ends_at',to_char(v_end at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise exception 'VALIDATION_ERROR' using errcode='PT400';
end;$$;

-- Private projection only; callers must already authorize the business/resource.
-- p_at is supplied by trusted database code, never an HTTP pricing authority.
create function app.service_price(p_business uuid,p_staff uuid,p_service uuid,p_at timestamptz) returns jsonb
language plpgsql stable set search_path='' as $$
declare s public.services;v_override integer;v_state text;v_price integer;v_until timestamptz;
begin
 select * into s from public.services where business_id=p_business and id=p_service;
 if s.id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 if p_at is null or not isfinite(p_at) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 select price_override_cents into v_override from public.staff_services where business_id=p_business and staff_member_id=p_staff and service_id=p_service;
 v_price:=coalesce(v_override,s.price_cents);
 if v_override is not null then v_state:='override';
 elsif s.promotion_price_cents is null then v_state:='none';
 elsif p_at<s.promotion_starts_at then v_state:='scheduled';v_until:=s.promotion_starts_at;
 elsif p_at<s.promotion_ends_at then v_state:='active';v_price:=s.promotion_price_cents;v_until:=s.promotion_ends_at;
 else v_state:='expired';end if;
 return jsonb_build_object('price_cents',v_price,'regular_price_cents',coalesce(v_override,s.price_cents),
  'promotion_price_cents',case when v_override is null then s.promotion_price_cents end,
  'promotion_starts_at',case when v_override is null then s.promotion_starts_at end,
  'promotion_ends_at',case when v_override is null then s.promotion_ends_at end,
  'promotion_state',v_state,'valid_until',v_until,'evaluated_at',p_at);
end;$$;
revoke all on function app.service_promotion_payload(jsonb),app.service_price(uuid,uuid,uuid,timestamptz) from public,anon,authenticated,service_role,app_server;

create or replace function app.catalog_payload(p_kind text,p_data jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare v_name text; v_result jsonb; v_assignments jsonb:='[]'; v_item jsonb; v_id uuid;
  v_price integer; v_duration integer; v_ids uuid[]:='{}'; v_member uuid;
begin
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if p_kind='service' then
    if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('name','description','category','price_cents','duration_minutes','buffer_minutes','active','sort_order','promotion_price_cents','promotion_starts_at','promotion_ends_at')) then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    v_name:=normalize(btrim(p_data->>'name'),NFC);
    if jsonb_typeof(p_data->'name') is distinct from 'string' or length(v_name) not between 1 and 100 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    if (p_data ? 'description' and jsonb_typeof(p_data->'description') not in ('string','null'))
      or (p_data ? 'category' and jsonb_typeof(p_data->'category') not in ('string','null'))
      or length(p_data->>'description')>1000 or length(p_data->>'category')>100 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    v_result:=jsonb_build_object('name',v_name,'description',nullif(btrim(p_data->>'description'),''),'category',nullif(btrim(p_data->>'category'),''),
      'price_cents',app.catalog_integer(p_data,'price_cents',0,2147483647),
      'duration_minutes',app.catalog_integer(p_data,'duration_minutes',5,480),
      'buffer_minutes',app.catalog_integer(p_data,'buffer_minutes',0,120,0));
    v_result:=v_result||app.service_promotion_payload(p_data);
  elsif p_kind='staff' then
    if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('display_name','bio','member_id','active','accepts_online','sort_order','assignments')) then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    v_name:=normalize(btrim(p_data->>'display_name'),NFC);
    if jsonb_typeof(p_data->'display_name') is distinct from 'string' or length(v_name) not between 1 and 100 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    if (p_data ? 'bio' and jsonb_typeof(p_data->'bio') not in ('string','null')) or length(p_data->>'bio')>1000
      or (p_data ? 'member_id' and jsonb_typeof(p_data->'member_id') not in ('string','null'))
      or (p_data ? 'accepts_online' and jsonb_typeof(p_data->'accepts_online')<>'boolean') then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    v_member:=(p_data->>'member_id')::uuid;
    if p_data ? 'assignments' and jsonb_typeof(p_data->'assignments')<>'array' then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    if jsonb_array_length(coalesce(p_data->'assignments','[]'))>500 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    for v_item in select value from jsonb_array_elements(coalesce(p_data->'assignments','[]')) loop
      if jsonb_typeof(v_item)<>'object' or exists(select 1 from jsonb_object_keys(v_item) k where k not in ('service_id','price_override_cents','duration_override_minutes'))
        or jsonb_typeof(v_item->'service_id') is distinct from 'string' then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
      v_id:=(v_item->>'service_id')::uuid;
      if v_id=any(v_ids) then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
      v_ids:=array_append(v_ids,v_id);
      v_price:=case when v_item->'price_override_cents' is null or v_item->'price_override_cents'='null' then null else app.catalog_integer(v_item,'price_override_cents',0,2147483647) end;
      v_duration:=case when v_item->'duration_override_minutes' is null or v_item->'duration_override_minutes'='null' then null else app.catalog_integer(v_item,'duration_override_minutes',5,480) end;
      v_assignments:=v_assignments||jsonb_build_array(jsonb_build_object('service_id',v_id,'price_override_cents',v_price,'duration_override_minutes',v_duration));
    end loop;
    select coalesce(jsonb_agg(value order by value->>'service_id'),'[]') into v_assignments from jsonb_array_elements(v_assignments);
    v_result:=jsonb_build_object('display_name',v_name,'bio',nullif(btrim(p_data->>'bio'),''),'member_id',v_member,
      'accepts_online',coalesce((p_data->>'accepts_online')::boolean,true),'assignments',v_assignments);
  else raise exception 'VALIDATION_ERROR' using errcode='PT400';
  end if;
  if p_data ? 'active' and jsonb_typeof(p_data->'active')<>'boolean' then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  return v_result||jsonb_build_object('active',coalesce((p_data->>'active')::boolean,true),'sort_order',app.catalog_integer(p_data,'sort_order',0,10000,0));
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then
  raise exception 'VALIDATION_ERROR' using errcode='PT400';
end;
$$;

create or replace function app.write_catalog(p_business_id uuid,p_kind text,p_id uuid,p_action text,p_data jsonb,p_key uuid,p_expected integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members; v_staff public.staff_members; v_service public.services;
  v_previous app.catalog_requests; v_payload jsonb; v_hash bytea; v_operation text;
  v_result jsonb; v_before jsonb; v_version integer; v_deleted timestamptz; v_item jsonb;
  v_member uuid; v_service_id uuid;v_promo integer;v_promo_start timestamptz;v_promo_end timestamptz; v_trace uuid:=app.current_request_id();
begin
  v_actor:=app.require_member(p_business_id,true);
  if p_kind is null or p_kind not in ('staff','service') or p_action is null or p_action not in ('create','update','archive','restore') or p_id is null or p_key is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if p_action in ('create','update') then v_payload:=app.catalog_payload(p_kind,p_data);
  else
    if p_data is distinct from '{}'::jsonb then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
    v_payload:='{}';
  end if;
  v_actor:=app.lock_managed_business(p_business_id);
  v_operation:=p_kind||'.'||p_action;
  v_hash:=extensions.digest(jsonb_build_array(p_kind,p_id,p_action,v_payload,p_expected)::text,'sha256');
  select r.* into v_previous from app.catalog_requests r where r.business_id=p_business_id and r.user_id=auth.uid() and r.operation=v_operation and r.key=p_key for update;
  if v_previous.key is not null and v_previous.created_at<=clock_timestamp()-interval '48 hours' then
    delete from app.catalog_requests where business_id=p_business_id and user_id=auth.uid() and operation=v_operation and key=p_key;
    v_previous:=null;
  end if;
  if p_kind='staff' then
    select s.* into v_staff from public.staff_members s where s.id=p_id and s.business_id=p_business_id for update;
    v_version:=v_staff.version;v_deleted:=v_staff.deleted_at;
  else
    select s.* into v_service from public.services s where s.id=p_id and s.business_id=p_business_id for update;
    v_version:=v_service.version;v_deleted:=v_service.deleted_at;
  end if;
  if v_previous.key is not null then
    if v_version is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
    if v_previous.request_hash<>v_hash then raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode='PT409'; end if;
    return v_previous.result;
  end if;
  if p_action='create' then
    if v_version is not null then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409'; end if;
    if (p_kind='staff' and exists(select 1 from public.staff_members where id=p_id)) or (p_kind='service' and exists(select 1 from public.services where id=p_id)) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409'; end if;
    if p_expected is not null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  else
    if v_version is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
    if p_expected is null then raise exception 'PRECONDITION_REQUIRED' using errcode='PT428'; end if;
    if v_version<>p_expected then raise exception 'PRECONDITION_FAILED' using errcode='PT412'; end if;
    if (p_action in ('update','archive') and v_deleted is not null) or (p_action='restore' and v_deleted is null) then raise exception 'RESOURCE_STATE_CONFLICT' using errcode='PT409'; end if;
    v_before:=jsonb_build_object('id',p_id,'version',v_version,'deleted_at',v_deleted);
  end if;
  if p_kind='service' and p_action in ('create','update','restore') and exists(select 1 from public.services s where s.business_id=p_business_id and s.id<>p_id and s.deleted_at is null
    and lower(normalize(btrim(s.name),NFC))=lower(normalize(btrim(case when p_action='restore' then v_service.name else v_payload->>'name' end),NFC))) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409'; end if;
  if p_kind='service' and p_action in ('create','update') then
    if v_payload ? 'promotion_price_cents' then
      v_promo:=(v_payload->>'promotion_price_cents')::integer;v_promo_start:=(v_payload->>'promotion_starts_at')::timestamptz;v_promo_end:=(v_payload->>'promotion_ends_at')::timestamptz;
    else v_promo:=v_service.promotion_price_cents;v_promo_start:=v_service.promotion_starts_at;v_promo_end:=v_service.promotion_ends_at;end if;
    if v_promo is not null and v_promo>=(v_payload->>'price_cents')::integer then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
    if v_before is not null then v_before:=v_before||jsonb_build_object('price_cents',v_service.price_cents,'promotion_price_cents',v_service.promotion_price_cents,'promotion_starts_at',v_service.promotion_starts_at,'promotion_ends_at',v_service.promotion_ends_at);end if;
  end if;
  if p_kind='staff' and p_action in ('create','update','restore') then
    v_member:=case when p_action='restore' then v_staff.member_id else (v_payload->>'member_id')::uuid end;
    if v_member is not null and exists(select 1 from public.staff_members s where s.business_id=p_business_id and s.id<>p_id and s.member_id=v_member and s.deleted_at is null) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409'; end if;
  end if;
  if p_action in ('create','update') then
    if p_kind='staff' then
      v_member:=(v_payload->>'member_id')::uuid;
      if v_member is not null and (p_action='create' or v_member is distinct from v_staff.member_id) then
        if not exists(select 1 from public.business_members m join public.users u on u.id=m.user_id join auth.users a on a.id=u.id
          where m.business_id=p_business_id and m.id=v_member and m.status='active' and u.deleted_at is null and a.email_confirmed_at is not null) then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
      end if;
      for v_item in select value from jsonb_array_elements(v_payload->'assignments') loop
        v_service_id:=(v_item->>'service_id')::uuid;
        select s.* into v_service from public.services s where s.id=v_service_id and s.business_id=p_business_id;
        if v_service.id is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
        if v_service.deleted_at is not null and not exists(select 1 from public.staff_services a where a.business_id=p_business_id and a.staff_member_id=p_id and a.service_id=v_service_id) then raise exception 'RESOURCE_STATE_CONFLICT' using errcode='PT409'; end if;
      end loop;
      if p_action='create' then
        insert into public.staff_members(id,business_id,member_id,display_name,bio,active,accepts_online,sort_order)
          values(p_id,p_business_id,v_member,v_payload->>'display_name',v_payload->>'bio',(v_payload->>'active')::boolean,(v_payload->>'accepts_online')::boolean,(v_payload->>'sort_order')::integer) returning * into v_staff;
      else
        update public.staff_members set member_id=v_member,display_name=v_payload->>'display_name',bio=v_payload->>'bio',active=(v_payload->>'active')::boolean,
          accepts_online=(v_payload->>'accepts_online')::boolean,sort_order=(v_payload->>'sort_order')::integer where id=p_id and business_id=p_business_id returning * into v_staff;
      end if;
      delete from public.staff_services where business_id=p_business_id and staff_member_id=p_id;
      insert into public.staff_services(business_id,staff_member_id,service_id,price_override_cents,duration_override_minutes)
        select p_business_id,p_id,(i->>'service_id')::uuid,(i->>'price_override_cents')::integer,(i->>'duration_override_minutes')::smallint from jsonb_array_elements(v_payload->'assignments') i;
    else
      if p_action='create' then
        insert into public.services(id,business_id,name,description,category,price_cents,duration_minutes,buffer_minutes,active,sort_order,promotion_price_cents,promotion_starts_at,promotion_ends_at)
          values(p_id,p_business_id,v_payload->>'name',v_payload->>'description',v_payload->>'category',(v_payload->>'price_cents')::integer,
          (v_payload->>'duration_minutes')::smallint,(v_payload->>'buffer_minutes')::smallint,(v_payload->>'active')::boolean,(v_payload->>'sort_order')::integer,v_promo,v_promo_start,v_promo_end) returning * into v_service;
      else
        update public.services set name=v_payload->>'name',description=v_payload->>'description',category=v_payload->>'category',price_cents=(v_payload->>'price_cents')::integer,
          promotion_price_cents=v_promo,promotion_starts_at=v_promo_start,promotion_ends_at=v_promo_end,duration_minutes=(v_payload->>'duration_minutes')::smallint,buffer_minutes=(v_payload->>'buffer_minutes')::smallint,active=(v_payload->>'active')::boolean,sort_order=(v_payload->>'sort_order')::integer
          where id=p_id and business_id=p_business_id returning * into v_service;
      end if;
    end if;
  elsif p_kind='staff' then
    update public.staff_members set deleted_at=case when p_action='archive' then clock_timestamp() else null end where id=p_id and business_id=p_business_id returning * into v_staff;
  else
    update public.services set deleted_at=case when p_action='archive' then clock_timestamp() else null end where id=p_id and business_id=p_business_id returning * into v_service;
  end if;
  v_result:=jsonb_build_object('id',p_id,'business_id',p_business_id,'kind',p_kind,'version',case when p_kind='staff' then v_staff.version else v_service.version end,
    'active',case when p_kind='staff' then v_staff.active else v_service.active end,'deleted_at',case when p_kind='staff' then v_staff.deleted_at else v_service.deleted_at end);
  if p_kind='service' then v_result:=v_result||jsonb_build_object('price_cents',v_service.price_cents,'promotion_price_cents',v_service.promotion_price_cents,'promotion_starts_at',v_service.promotion_starts_at,'promotion_ends_at',v_service.promotion_ends_at);end if;
  insert into public.audit_logs(business_id,actor_type,actor_user_id,action,entity_type,entity_id,before_data,after_data,request_id)
    values(p_business_id,'user',auth.uid(),'catalog.'||v_operation,p_kind,p_id,v_before,v_result,v_trace);
  insert into app.catalog_requests(business_id,user_id,operation,key,request_hash,result,origin_request_id)
    values(p_business_id,auth.uid(),v_operation,p_key,v_hash,v_result,v_trace);
  return v_result;
end;
$$;

create or replace function api.list_catalog(p_business_id uuid,p_include_archived boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.business_members;v_now timestamptz:=clock_timestamp();
begin
  v_actor:=app.require_member(p_business_id,false);
  if p_include_archived is null then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  return jsonb_build_object('timezone',(select timezone from public.businesses where id=p_business_id),'pricing_version',2,
    'staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'business_id',s.business_id,
      'member_id',case when v_actor.role in ('owner','admin') then s.member_id else null end,'display_name',s.display_name,'bio',s.bio,
      'active',s.active,'accepts_online',s.accepts_online,'sort_order',s.sort_order,'version',s.version,'deleted_at',s.deleted_at) order by s.sort_order,lower(s.display_name),s.id)
      from public.staff_members s where s.business_id=p_business_id and (p_include_archived or s.deleted_at is null)),'[]'),
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'business_id',s.business_id,'name',s.name,'description',s.description,'category',s.category,
      'price_cents',s.price_cents,'promotion_price_cents',s.promotion_price_cents,'promotion_starts_at',s.promotion_starts_at,'promotion_ends_at',s.promotion_ends_at,'pricing',app.service_price(p_business_id,null,s.id,v_now),'currency',s.currency,'duration_minutes',s.duration_minutes,'buffer_minutes',s.buffer_minutes,'active',s.active,'sort_order',s.sort_order,
      'version',s.version,'deleted_at',s.deleted_at) order by s.sort_order,lower(s.name),s.id)
      from public.services s where s.business_id=p_business_id and (p_include_archived or s.deleted_at is null)),'[]'),
    'assignments',coalesce((select jsonb_agg(jsonb_build_object('staff_member_id',a.staff_member_id,'service_id',a.service_id,'price_override_cents',a.price_override_cents,
      'duration_override_minutes',a.duration_override_minutes) order by a.staff_member_id,a.service_id) from public.staff_services a
      join public.staff_members s on s.business_id=a.business_id and s.id=a.staff_member_id
      where a.business_id=p_business_id and (p_include_archived or s.deleted_at is null)),'[]')
  );
end;
$$;

create or replace function app_internal.get_public_catalog(p_slug text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_business jsonb;v_business_id uuid;v_now timestamptz:=clock_timestamp();
begin
 v_business:=app_internal.get_public_business(p_slug);
 if v_business is null then return null;end if;
 v_business_id:=(v_business->>'id')::uuid;
 return jsonb_build_object('business',v_business,'professionals',coalesce((
  select jsonb_agg(jsonb_build_object('id',s.id,'display_name',s.display_name,'bio',s.bio,'services',(
   select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'description',v.description,'category',v.category,'price_cents',(app.service_price(v_business_id,s.id,v.id,v_now)->>'price_cents')::integer,'pricing',app.service_price(v_business_id,s.id,v.id,v_now),'currency',v.currency,'duration_minutes',coalesce(l.duration_override_minutes,v.duration_minutes)) order by v.sort_order,v.name,v.id)
   from public.staff_services l join public.services v on v.business_id=l.business_id and v.id=l.service_id
   where l.business_id=v_business_id and l.staff_member_id=s.id and v.active and v.deleted_at is null
  )) order by s.sort_order,s.display_name,s.id)
  from public.staff_members s where s.business_id=v_business_id and s.active and s.deleted_at is null and s.accepts_online
  and exists(select 1 from public.staff_services l join public.services v on v.business_id=l.business_id and v.id=l.service_id where l.business_id=v_business_id and l.staff_member_id=s.id and v.active and v.deleted_at is null)
 ),'[]'::jsonb));
end;$$;

create or replace function app.schedule_snapshot(p_business_id uuid,p_staff_id uuid,p_service_id uuid,p_from text,p_days integer default 1) returns jsonb language plpgsql stable set search_path='' as $$
declare v_actor public.business_members;v_staff public.staff_members;v_service public.services;v_link public.staff_services;v_zone text;v_today date;v_from date;v_date date;v_settings public.business_settings;v_intervals jsonb;v_global public.schedule_exceptions;v_own public.schedule_exceptions;v_days jsonb:='[]';v_resolved jsonb;v_candidates jsonb;v_item jsonb;v_start timestamptz;v_end timestamptz;v_warning text;v_now timestamptz:=clock_timestamp();
begin

 select * into v_staff from public.staff_members where business_id=p_business_id and id=p_staff_id;
 select * into v_service from public.services where business_id=p_business_id and id=p_service_id and active and deleted_at is null;
 select * into v_link from public.staff_services where business_id=p_business_id and staff_member_id=p_staff_id and service_id=p_service_id;
 if not v_staff.active or v_service.id is null or v_link.service_id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 select timezone,(v_now at time zone timezone)::date into v_zone,v_today from public.businesses where id=p_business_id;
 select * into v_settings from public.business_settings where business_id=p_business_id;
 v_from:=app.schedule_date(p_from);
 if p_days is null or p_days<1 or p_days>7 or v_from<v_today or v_from+p_days-1>v_today+v_settings.max_advance_days then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 for v_date in select generate_series(v_from::timestamp,(v_from+p_days-1)::timestamp,interval '1 day')::date loop
  select * into v_global from public.schedule_exceptions where business_id=p_business_id and staff_member_id is null and local_date=v_date and deleted_at is null;
  select * into v_own from public.schedule_exceptions where business_id=p_business_id and staff_member_id=p_staff_id and local_date=v_date and deleted_at is null;
  if v_global.kind='closed' or v_own.kind='closed' then v_intervals:='[]';
  elsif v_own.id is not null then v_intervals:=v_own.intervals;
  elsif v_global.id is not null then v_intervals:=v_global.intervals;
  else
   select coalesce(jsonb_agg(jsonb_build_object('start_minute',h.start_minute,'end_minute',h.end_minute) order by h.start_minute),'[]') into v_intervals from public.working_hours h where h.business_id=p_business_id and h.weekday=extract(isodow from v_date) and h.plan_id=(select p.id from public.staff_working_plans p where p.business_id=p_business_id and p.staff_member_id=p_staff_id and p.superseded_at is null and p.effective_from<=v_date order by p.effective_from desc limit 1);
  end if;
  v_resolved:='[]';v_warning:=null;
  for v_item in select value from jsonb_array_elements(v_intervals) loop
   v_start:=app.schedule_instant(v_date,(v_item->>'start_minute')::integer,v_zone);v_end:=app.schedule_instant(v_date,(v_item->>'end_minute')::integer,v_zone);
   if v_start is null or v_end is null or v_end<=v_start then v_warning:='INVALID_LOCAL_INTERVAL';else v_resolved:=v_resolved||jsonb_build_array(jsonb_build_object('start',v_start,'end',v_end));end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('start',t,'label',to_char(t at time zone v_zone,'HH24:MI')) order by t),'[]') into v_candidates from (
   select t,row_number() over(partition by t at time zone v_zone order by t) n from jsonb_array_elements(v_resolved) a cross join lateral generate_series((a->>'start')::timestamptz,(a->>'end')::timestamptz-interval '1 minute',interval '1 minute') t
   where (extract(hour from t at time zone v_zone)::integer*60+extract(minute from t at time zone v_zone)::integer)%v_settings.slot_interval_minutes=0
  ) c where n=1;
  v_days:=v_days||jsonb_build_array(jsonb_build_object('date',v_date,'intervals',v_resolved,'candidates',v_candidates,'warning',v_warning));
 end loop;
 return jsonb_build_object('mode','schedule_preview','can_book',false,'occupancy_checked',true,'timezone',v_zone,'now',v_now,'staff_id',p_staff_id,'staff_version',v_staff.version,'service_id',p_service_id,'service_version',v_service.version,'global_version',coalesce((select version from app.calendar_controls where business_id=p_business_id),1),'settings_version',v_settings.version,'business_version',(select version from public.businesses where id=p_business_id),'occupied',coalesce((select jsonb_agg(jsonb_build_object('start',o.starts_at,'end',o.blocked_until)) from app.appointment_occupancy o where o.business_id=p_business_id and o.staff_member_id=p_staff_id and o.released_at is null and o.starts_at<((v_from+p_days)::timestamp at time zone v_zone)+interval '26 hours' and o.blocked_until>(v_from::timestamp at time zone v_zone)-interval '26 hours'),'[]'),'duration_minutes',coalesce(v_link.duration_override_minutes,v_service.duration_minutes),'buffer_minutes',v_service.buffer_minutes,'min_notice_minutes',v_settings.min_notice_minutes,'price_cents',(app.service_price(p_business_id,p_staff_id,p_service_id,v_now)->>'price_cents')::integer,'pricing',app.service_price(p_business_id,p_staff_id,p_service_id,v_now),'days',v_days,'blocks',coalesce((select jsonb_agg(jsonb_build_object('start',starts_at,'end',ends_at)) from public.time_blocks where business_id=p_business_id and (staff_member_id is null or staff_member_id=p_staff_id) and deleted_at is null and ends_at>v_now),'[]'));
end;$$;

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

create or replace function api.manage_appointment(p_business_id uuid,p_action text,p_id uuid,p_data jsonb,p_key uuid,p_expected integer default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_actor public.business_members;v_old public.appointments;v_new public.appointments;v_staff public.staff_members;v_service public.services;v_customer public.customers;v_link public.staff_services;v_previous app.appointment_requests;v_context jsonb;v_actual jsonb;v_hash bytea;v_canonical jsonb;v_start timestamptz;v_customer_id uuid;v_staff_id uuid;v_service_id uuid;v_reason text;v_result jsonb;v_before jsonb;v_event uuid;v_event_type text;v_generation integer;v_constraint text;v_trace uuid:=app.current_request_id();
begin
 v_actor:=app.require_member(p_business_id,true);
 if p_id is null or p_key is null or p_action is null or p_action not in ('create','reschedule','cancel') or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 if p_action='create' then
  if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('customer_id','staff_id','service_id','starts_at','context_versions','expected_price_cents')) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  if p_expected is not null then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  v_customer_id:=(p_data->>'customer_id')::uuid;v_staff_id:=(p_data->>'staff_id')::uuid;v_service_id:=(p_data->>'service_id')::uuid;
  if v_customer_id is null or v_staff_id is null or v_service_id is null then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 else
  if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('starts_at','context_versions','reason') or (p_action='cancel' and k<>'reason')) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  if p_data ? 'reason' and jsonb_typeof(p_data->'reason') not in ('string','null') then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;v_reason:=app.schedule_reason(p_data->>'reason');
 end if;
 if p_action<>'cancel' then
  if jsonb_typeof(p_data->'starts_at') is distinct from 'string' or p_data->>'starts_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  v_start:=(p_data->>'starts_at')::timestamptz;if not isfinite(v_start) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
  v_context:=app.appointment_context(p_data->'context_versions',p_action);
 else v_context:='{}';end if;
 v_canonical:=jsonb_build_object('customer_id',v_customer_id,'staff_id',v_staff_id,'service_id',v_service_id,'starts_at',case when v_start is not null then to_char(v_start at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') end,'context',v_context,'reason',v_reason,'expected',p_expected);
 if p_action='create' and p_data ? 'expected_price_cents' then
  perform app.catalog_integer(p_data,'expected_price_cents',0,2147483647);
  v_canonical:=v_canonical||jsonb_build_object('expected_price_cents',(p_data->>'expected_price_cents')::integer);
 end if;
 v_actor:=app.lock_managed_business(p_business_id);
 v_hash:=extensions.digest(jsonb_build_array(1,p_business_id,auth.uid(),p_action,p_id,v_canonical)::text,'sha256');
 select * into v_previous from app.appointment_requests where business_id=p_business_id and user_id=auth.uid() and operation=p_action and key=p_key for update;
 if v_previous.key is not null and v_previous.created_at<=clock_timestamp()-interval '48 hours' then delete from app.appointment_requests where business_id=p_business_id and user_id=auth.uid() and operation=p_action and key=p_key;v_previous:=null;end if;
 if p_action<>'create' then
  select * into v_old from public.appointments where business_id=p_business_id and id=p_id;
  if v_old.id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;v_staff_id:=v_old.staff_member_id;v_customer_id:=v_old.customer_id;v_service_id:=v_old.service_id;
 end if;
 select * into v_staff from public.staff_members where business_id=p_business_id and id=v_staff_id for update;
 select * into v_customer from public.customers where business_id=p_business_id and id=v_customer_id for update;
 if v_staff.id is null or v_customer.id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 if p_action<>'create' then select * into v_old from public.appointments where business_id=p_business_id and id=p_id for update;end if;
 if v_previous.key is not null then
  if not exists(select 1 from public.appointments where business_id=p_business_id and id=p_id) then raise exception 'NOT_FOUND' using errcode='PT404';end if;
  if v_previous.request_hash<>v_hash then raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode='PT409';end if;return v_previous.result;
 end if;
 if p_action='create' then
  if exists(select 1 from public.appointments where id=p_id) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409';end if;
 else
  if p_expected is null then raise exception 'PRECONDITION_REQUIRED' using errcode='PT428';end if;
  if p_expected<>v_old.version then raise exception 'PRECONDITION_FAILED' using errcode='PT412';end if;
 end if;
 select * into v_service from public.services where business_id=p_business_id and id=v_service_id;
 if p_action<>'cancel' then
  if v_service.id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
  v_actual:=jsonb_build_object('staff',v_staff.version,'service',v_service.version,'customer',v_customer.version,'calendar',coalesce((select version from app.calendar_controls where business_id=p_business_id),1),'settings',(select version from public.business_settings where business_id=p_business_id),'business',(select version from public.businesses where id=p_business_id));
  perform app.check_appointment_context(v_context,v_actual);
 end if;
 if p_action<>'create' and (v_old.status<>'confirmed' or v_old.starts_at<=clock_timestamp()) then raise exception 'APPOINTMENT_STATE_CONFLICT' using errcode='PT409';end if;
 if p_action<>'cancel' then
  if not v_staff.active or v_staff.deleted_at is not null or not v_service.active or v_service.deleted_at is not null or (p_action='create' and v_customer.deleted_at is not null) then raise exception 'RESOURCE_STATE_CONFLICT' using errcode='PT409';end if;
  select * into v_link from public.staff_services where business_id=p_business_id and staff_member_id=v_staff_id and service_id=v_service_id;
  if v_link.service_id is null then raise exception 'SERVICE_NOT_AVAILABLE' using errcode='PT409';end if;
  if not app.appointment_time_allowed(p_business_id,v_staff_id,v_start,case when p_action='create' then coalesce(v_link.duration_override_minutes,v_service.duration_minutes) else v_old.duration_minutes_snapshot end,case when p_action='create' then v_service.buffer_minutes else v_old.buffer_minutes_snapshot end,true) then raise exception 'TIME_NOT_ALLOWED' using errcode='PT409';end if;
 end if;
 v_result:=app.apply_appointment_change(p_business_id,p_action,p_id,v_customer_id,v_staff_id,v_service_id,v_start,v_reason,auth.uid(),v_actor.id,null);
 if p_action='create' and p_data ? 'expected_price_cents' and (select price_cents_snapshot from public.appointments where business_id=p_business_id and id=p_id)<>(p_data->>'expected_price_cents')::integer then
  raise exception 'PRECONDITION_FAILED' using errcode='PT412';
 end if;
 insert into app.appointment_requests(business_id,user_id,operation,key,request_hash,result,origin_request_id) values(p_business_id,auth.uid(),p_action,p_key,v_hash,v_result,v_trace);return v_result;
exception
 when exclusion_violation then get stacked diagnostics v_constraint=constraint_name;if v_constraint='appointment_occupancy_no_overlap' then raise exception 'SLOT_TAKEN' using errcode='PT409';else raise;end if;
 when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise exception 'VALIDATION_ERROR' using errcode='PT400';
end;$$;

create or replace function app_internal.public_availability(p_slug text,p_staff uuid,p_service uuid,p_from text,p_days integer default 1,p_appointment uuid default null,p_token text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_business public.businesses;v_source jsonb;v_quote uuid;v public.appointments;v_cap app.public_manage_tokens;
begin
 v_business:=app.public_business(p_slug,false);
 if p_appointment is not null then
  v_cap:=app.public_manage(v_business.id,p_appointment,p_token);select * into v from public.appointments where business_id=v_business.id and id=p_appointment;
  if v.status<>'confirmed' or v.starts_at<=clock_timestamp() then raise exception 'APPOINTMENT_STATE_CONFLICT' using errcode='PT409';end if;
  p_staff:=v.staff_member_id;p_service:=v.service_id;
 end if;
 if not exists(select 1 from public.staff_members where business_id=v_business.id and id=p_staff and active and deleted_at is null and accepts_online) then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 v_source:=app.schedule_snapshot(v_business.id,p_staff,p_service,p_from,p_days);
 if p_appointment is not null then
  v_source:=v_source||jsonb_build_object('duration_minutes',v.duration_minutes_snapshot,'buffer_minutes',v.buffer_minutes_snapshot,'price_cents',v.price_cents_snapshot,'occupied',coalesce((select jsonb_agg(jsonb_build_object('start',starts_at,'end',blocked_until)) from app.appointment_occupancy where business_id=v_business.id and staff_member_id=p_staff and released_at is null and appointment_id<>p_appointment),'[]'));
 end if;
 insert into app.public_quotes(business_id,staff_id,service_id,versions,from_date,days) values(v_business.id,p_staff,p_service,jsonb_build_object('staff',v_source->'staff_version','service',v_source->'service_version','calendar',v_source->'global_version','settings',v_source->'settings_version','business',v_source->'business_version'),app.schedule_date(p_from),p_days) returning id into v_quote;
 update app.public_quotes set quoted_price_cents=(v_source->>'price_cents')::integer,
  expires_at=case when p_appointment is null and v_source->'pricing'->>'valid_until' is not null then least(expires_at,(v_source->'pricing'->>'valid_until')::timestamptz) else expires_at end
  where id=v_quote and business_id=v_business.id;
 return jsonb_build_object('pricing',case when p_appointment is null then v_source->'pricing' else null end,'quote_id',v_quote,'timezone',v_source->'timezone','price_cents',v_source->'price_cents','duration_minutes',v_source->'duration_minutes','slots',coalesce((
  select jsonb_agg(jsonb_build_object('date',d->>'date','start',c->>'start','end',to_char(((c->>'start')::timestamptz+make_interval(mins=>(v_source->>'duration_minutes')::integer)) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'label',c->>'label') order by (c->>'start')::timestamptz)
  from jsonb_array_elements(v_source->'days')d cross join lateral jsonb_array_elements(d->'candidates')c
  where (c->>'start')::timestamptz>=clock_timestamp()+make_interval(mins=>(v_source->>'min_notice_minutes')::integer)
  and exists(select 1 from jsonb_array_elements(d->'intervals')i where (i->>'start')::timestamptz<=(c->>'start')::timestamptz and (c->>'start')::timestamptz+make_interval(mins=>(v_source->>'duration_minutes')::integer)<=(i->>'end')::timestamptz)
  and not exists(select 1 from jsonb_array_elements((v_source->'blocks')||(v_source->'occupied'))b where (c->>'start')::timestamptz<(b->>'end')::timestamptz and (b->>'start')::timestamptz<(c->>'start')::timestamptz+make_interval(mins=>(v_source->>'duration_minutes')::integer+(v_source->>'buffer_minutes')::integer))
 ),'[]'));
end;$$;

create or replace function app_internal.public_create(p_slug text,p_attempt uuid,p_secret text,p_id uuid,p_key uuid,p_data jsonb,p_token text,p_expires timestamptz,p_envelope jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare b public.businesses;cap app.public_attempts;old app.public_booking_requests;v_hash bytea;s public.staff_members;v_service public.services;v_settings public.business_settings;v_link public.staff_services;v_customer uuid:=gen_random_uuid();v_payload jsonb;v_start timestamptz;v_result jsonb;v_token app.public_manage_tokens;v_constraint text;
begin
 b:=app.public_business(p_slug,false);cap:=app.public_attempt(b.id,p_attempt,p_secret);
 if p_id is null or p_key is null or jsonb_typeof(p_data) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_data)k where k not in ('staff_id','service_id','starts_at','quote_id','customer','privacy_policy_version')) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 if p_data->>'starts_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;v_start:=(p_data->>'starts_at')::timestamptz;
 if v_start is null or not isfinite(v_start) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 v_payload:=app.customer_payload(p_data->'customer');
 if v_payload->>'full_name' is null or v_payload->>'phone_raw' is null or (p_data->'customer') ? 'private_notes' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 b:=app.public_business(p_slug,true);cap:=app.public_attempt(b.id,p_attempt,p_secret);
 v_hash:=extensions.digest(jsonb_build_array(1,b.id,p_attempt,p_id,p_data-'starts_at',to_char(v_start at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text,'sha256');
 select * into old from app.public_booking_requests where business_id=b.id and authority_id=p_attempt and operation='create' and key=p_key for update;
 if old.key is not null and old.created_at>clock_timestamp()-interval '48 hours' then
  if old.request_hash<>v_hash then raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode='PT409';end if;
  select * into v_token from app.public_manage_tokens where business_id=b.id and appointment_id=old.appointment_id and generation=old.generation and revoked_at is null and expires_at>clock_timestamp();
  if v_token.appointment_id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
  return old.result||jsonb_build_object('envelope',v_token.envelope,'token_expires_at',v_token.expires_at,'generation',v_token.generation);
 end if;
 if exists(select 1 from public.appointments where id=p_id) then raise exception 'DUPLICATE_RESOURCE' using errcode='PT409';end if;
 if exists(select 1 from public.appointments where business_id=b.id and creator_attempt_id=p_attempt) then raise exception 'ATTEMPT_ALREADY_USED' using errcode='PT409';end if;
 if old.key is not null then delete from app.public_booking_requests where business_id=b.id and authority_id=p_attempt and operation='create' and key=p_key;end if;
 select * into s from public.staff_members where business_id=b.id and id=(p_data->>'staff_id')::uuid for update;
 select * into v_service from public.services where business_id=b.id and id=(p_data->>'service_id')::uuid;
 select * into v_link from public.staff_services where business_id=b.id and staff_member_id=s.id and service_id=v_service.id;
 if s.id is null or not s.active or s.deleted_at is not null or not s.accepts_online or v_service.id is null or not v_service.active or v_service.deleted_at is not null or v_link.service_id is null then raise exception 'NOT_FOUND' using errcode='PT404';end if;
 select * into v_settings from public.business_settings where business_id=b.id;
 if not v_settings.auto_confirm then raise exception 'PUBLIC_CREATION_UNSUPPORTED' using errcode='PT409';end if;
 if v_settings.privacy_policy_version is null then raise exception 'PRIVACY_NOTICE_UNAVAILABLE' using errcode='PT503';end if;
 if p_data->>'privacy_policy_version' is distinct from v_settings.privacy_policy_version or (v_settings.require_email and v_payload->>'email' is null) then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;
 perform app.public_validate_quote(b.id,(p_data->>'quote_id')::uuid,s.id,v_service.id,v_start);
 if not app.appointment_time_allowed(b.id,s.id,v_start,coalesce(v_link.duration_override_minutes,v_service.duration_minutes),v_service.buffer_minutes,true) then raise exception 'TIME_NOT_ALLOWED' using errcode='PT409';end if;
 if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' or p_expires is distinct from v_start+interval '24 hours' then raise exception 'VALIDATION_ERROR' using errcode='PT400';end if;perform app.public_token_envelope(p_envelope,p_expires);
 insert into public.customers(id,business_id,full_name,phone_raw,email,instagram_handle,phone_status,source) values(v_customer,b.id,v_payload->>'full_name',v_payload->>'phone_raw',v_payload->>'email',v_payload->>'instagram_handle',v_payload->>'phone_status','public_booking');
 v_result:=app.apply_appointment_change(b.id,'create',p_id,v_customer,s.id,v_service.id,v_start,null,null,null,p_attempt);
 -- Recheck after shared creation: crossing a pricing boundary rolls back every effect.
 perform app.public_validate_quote(b.id,(p_data->>'quote_id')::uuid,s.id,v_service.id,v_start);
 if exists(select 1 from app.public_quotes q join public.appointments a on a.business_id=q.business_id and a.id=p_id where q.business_id=b.id and q.id=(p_data->>'quote_id')::uuid and q.quoted_price_cents is not null and q.quoted_price_cents<>a.price_cents_snapshot) then raise exception 'PRECONDITION_FAILED' using errcode='PT412';end if;
 insert into app.public_manage_tokens(business_id,appointment_id,generation,token_hash,expires_at,envelope,issued_by_attempt) values(b.id,p_id,1,extensions.digest(p_token,'sha256'),p_expires,p_envelope,p_attempt);
 insert into app.public_privacy_ack(business_id,appointment_id,customer_id,notice_version) values(b.id,p_id,v_customer,v_settings.privacy_policy_version);
 insert into app.public_booking_requests(business_id,authority_id,operation,key,request_hash,result,appointment_id,generation,origin_request_id) values(b.id,p_attempt,'create',p_key,v_hash,v_result,p_id,1,app.current_request_id());
 return v_result||jsonb_build_object('envelope',p_envelope,'token_expires_at',p_expires,'generation',1);
exception
 when exclusion_violation then get stacked diagnostics v_constraint=constraint_name;if v_constraint='appointment_occupancy_no_overlap' then raise exception 'SLOT_TAKEN' using errcode='PT409';else raise;end if;
 when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise exception 'VALIDATION_ERROR' using errcode='PT400';
end;$$;

-- Existing function identities/owners/grants are preserved by OR REPLACE.
