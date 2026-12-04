-- Private feedback: one review per booking, after its end, without attendance gates.
create table app.appointment_reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  appointment_id uuid not null,
  rating smallint not null check (rating between 1 and 5),
  comment text check (length(comment) between 1 and 2000),
  authority_id uuid not null,
  generation integer not null check (generation > 0),
  submission_key uuid not null,
  request_hash bytea not null,
  request_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, appointment_id),
  foreign key (business_id, appointment_id) references public.appointments(business_id,id),
  foreign key (business_id, authority_id) references app.public_attempts(business_id,id)
);
create index appointment_reviews_page on app.appointment_reviews(business_id,created_at desc,id desc);
alter table app.appointment_reviews enable row level security;
alter table app.appointment_reviews force row level security;
revoke all on app.appointment_reviews from public,anon,authenticated,service_role,app_server;

create function app_internal.public_review_status(p_slug text,p_id uuid,p_token text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare b public.businesses; v_end timestamptz; v_submitted boolean;
begin
  b := app.public_business(p_slug,false);
  perform app.public_manage(b.id,p_id,p_token);
  select a.ends_at into v_end from public.appointments a where a.business_id=b.id and a.id=p_id;
  if v_end is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  v_submitted := exists(select 1 from app.appointment_reviews r where r.business_id=b.id and r.appointment_id=p_id);
  return jsonb_build_object('submitted',v_submitted,'can_submit',not v_submitted and v_end<=clock_timestamp());
end; $$;

create function app_internal.submit_private_review(
  p_slug text,p_id uuid,p_token text,p_key uuid,p_expected integer,p_rating integer,p_comment text default null
) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare b public.businesses; cap app.public_manage_tokens; a public.appointments;
  v_old app.appointment_reviews; v_hash bytea; v_comment text; v_id uuid; v_trace uuid:=app.current_request_id();
begin
  b := app.public_business(p_slug,false); cap := app.public_manage(b.id,p_id,p_token);
  b := app.public_business(p_slug,true); cap := app.public_manage(b.id,p_id,p_token);
  select t.* into a from public.appointments t where t.business_id=b.id and t.id=p_id for update;
  if a.id is null then raise exception 'NOT_FOUND' using errcode='PT404'; end if;
  if p_key is null or p_rating is null or p_rating not between 1 and 5 then
    raise exception 'VALIDATION_ERROR' using errcode='PT400';
  end if;
  v_comment := nullif(normalize(btrim(coalesce(p_comment,'')),NFC),'');
  if length(v_comment)>2000 or regexp_replace(v_comment,E'[\n\t]','','g') ~ '[[:cntrl:]]' then
    raise exception 'VALIDATION_ERROR' using errcode='PT400';
  end if;
  v_hash := extensions.digest(jsonb_build_array(1,b.id,p_id,cap.issued_by_attempt,cap.generation,p_expected,p_rating,v_comment)::text,'sha256');
  select r.* into v_old from app.appointment_reviews r where r.business_id=b.id and r.appointment_id=p_id;
  if v_old.id is not null then
    if v_old.submission_key=p_key and v_old.authority_id=cap.issued_by_attempt and v_old.generation=cap.generation then
      if v_old.request_hash<>v_hash then raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode='PT409'; end if;
      return jsonb_build_object('id',v_old.id,'submitted',true);
    end if;
    raise exception 'REVIEW_ALREADY_SUBMITTED' using errcode='PT409';
  end if;
  if p_expected is null then raise exception 'PRECONDITION_REQUIRED' using errcode='PT428'; end if;
  if p_expected<>a.version then raise exception 'PRECONDITION_FAILED' using errcode='PT412'; end if;
  if a.ends_at>clock_timestamp() then raise exception 'REVIEW_NOT_FINISHED' using errcode='PT409'; end if;
  insert into app.appointment_reviews(business_id,appointment_id,rating,comment,authority_id,generation,submission_key,request_hash,request_id)
    values(b.id,p_id,p_rating,v_comment,cap.issued_by_attempt,cap.generation,p_key,v_hash,v_trace) returning id into v_id;
  insert into public.audit_logs(business_id,actor_type,actor_attempt_id,action,entity_type,entity_id,after_data,request_id)
    values(b.id,'public',cap.issued_by_attempt,'review.submitted','appointment_review',v_id,
      jsonb_build_object('appointment_id',p_id,'authority_id',cap.issued_by_attempt,'generation',cap.generation),v_trace);
  return jsonb_build_object('id',v_id,'submitted',true);
end; $$;

create function api.list_private_reviews_page(p_business_id uuid,p_limit integer default 50,p_cursor text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_cursor jsonb; v_created timestamptz; v_id uuid;
begin
  perform app.require_member(p_business_id,true);
  if p_limit is null or p_limit not between 1 and 200 then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end if;
  if p_cursor is not null then begin
    if length(p_cursor) not between 1 and 1024 or p_cursor !~ '^[A-Za-z0-9_-]+$' then raise exception 'Invalid cursor'; end if;
    v_cursor:=convert_from(decode(translate(p_cursor,'-_','+/')||repeat('=',(4-length(p_cursor)%4)%4),'base64'),'UTF8')::jsonb;
    if jsonb_typeof(v_cursor) is distinct from 'object' or (select count(*) from jsonb_object_keys(v_cursor))<>4
      or v_cursor->>'v' is distinct from '1' or v_cursor->>'business_id' is distinct from p_business_id::text
      or jsonb_typeof(v_cursor->'id') is distinct from 'string' or jsonb_typeof(v_cursor->'created_at') is distinct from 'string' then raise exception 'Invalid cursor'; end if;
    v_created:=(v_cursor->>'created_at')::timestamptz;v_id:=(v_cursor->>'id')::uuid;
    if v_created is null or not isfinite(v_created) or v_id is null then raise exception 'Invalid cursor'; end if;
  exception when others then raise exception 'VALIDATION_ERROR' using errcode='PT400'; end; end if;
  return (
    with candidates as materialized (
      select r.id,r.appointment_id,r.rating,r.comment,r.created_at,c.full_name as customer_name,s.display_name as staff_name,a.service_name_snapshot as service_name,a.starts_at
      from app.appointment_reviews r join public.appointments a on a.business_id=r.business_id and a.id=r.appointment_id
      join public.customers c on c.business_id=a.business_id and c.id=a.customer_id
      join public.staff_members s on s.business_id=a.business_id and s.id=a.staff_member_id
      where r.business_id=p_business_id and (v_created is null or (r.created_at,r.id)<(v_created,v_id))
      order by r.created_at desc,r.id desc limit p_limit+1
    ), visible as (select * from candidates order by created_at desc,id desc limit p_limit)
    select jsonb_build_object('timezone',(select timezone from public.businesses where id=p_business_id),
      'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'appointment_id',r.appointment_id,'rating',r.rating,'comment',r.comment,'created_at',r.created_at,'customer_name',r.customer_name,'staff_name',r.staff_name,'service_name',r.service_name,'starts_at',r.starts_at) order by r.created_at desc,r.id desc) from visible r),'[]'::jsonb),
      'page',jsonb_build_object('has_more',(select count(*)>p_limit from candidates),'next_cursor',case when (select count(*)>p_limit from candidates) then
        (select rtrim(translate(replace(encode(convert_to(jsonb_build_object('v',1,'business_id',p_business_id,'created_at',r.created_at,'id',r.id)::text,'UTF8'),'base64'),E'\n',''),'+/','-_'),'=') from visible r order by r.created_at,r.id limit 1) else null end))
  );
end; $$;
revoke all on function app_internal.public_review_status(text,uuid,text),app_internal.submit_private_review(text,uuid,text,uuid,integer,integer,text),api.list_private_reviews_page(uuid,integer,text)
  from public,anon,authenticated,service_role,app_server;
grant execute on function app_internal.public_review_status(text,uuid,text),app_internal.submit_private_review(text,uuid,text,uuid,integer,integer,text) to app_server;
grant execute on function api.list_private_reviews_page(uuid,integer,text) to authenticated;
