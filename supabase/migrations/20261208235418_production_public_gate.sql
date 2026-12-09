-- Production has a separate immutable deployment binding and starts disabled.
-- No activation, credentials, accounts or existing business settings are changed.
alter table public.business_settings alter column public_booking_enabled set default false;
alter table app.public_booking_runtime
  add column production_enabled boolean not null default false,
  add column production_origin text,
  add column production_site_id uuid,
  add column production_project_ref text,
  add constraint production_binding_complete check (
    (production_origin is null and production_site_id is null and production_project_ref is null and not production_enabled)
    or (production_origin is not null and production_site_id is not null and production_project_ref is not null
      and production_origin ~ '^https://[a-z0-9]+(-[a-z0-9]+)*[.]netlify[.]app$'
      and length(production_origin)<=253 and production_project_ref ~ '^[a-z]{20}$'
      and production_project_ref not in ('kuqtskhtsvpluhalxiav','aadrzawmzrstpyuluxqk')
      and production_site_id<>'6900a7eb-b40b-420d-a283-d3ad1827b6cb'::uuid
      and not disposable and not staging_enabled)
  );

create function app.guard_production_binding()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.production_origin is not null and
    (old.production_origin,old.production_site_id,old.production_project_ref)
      is distinct from (new.production_origin,new.production_site_id,new.production_project_ref) then
    raise exception 'PRODUCTION_BINDING_IMMUTABLE' using errcode='23514';
  end if;
  return new;
end;$$;
revoke all on function app.guard_production_binding() from public,anon,authenticated,app_server,service_role;
create trigger guard_production_binding before update on app.public_booking_runtime
for each row execute function app.guard_production_binding();

create function app_internal.public_production_ready(p_origin text,p_site_id uuid,p_project_ref text)
returns boolean language sql volatile security definer set search_path='' as $$
  select coalesce((select production_enabled and not disposable and not staging_enabled
    and production_origin=p_origin and production_site_id=p_site_id and production_project_ref=p_project_ref
    from app.public_booking_runtime where id),false);
$$;
revoke all on function app_internal.public_production_ready(text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function app_internal.public_production_ready(text,uuid,text) to app_server;

-- Existing signatures, actor checks and lock order remain unchanged. Reservation
-- mutations re-enter this VOLATILE guard after acquiring their tenant root.
-- Already authorized reads/attempt issuance may finish after closure; they cannot
-- authorize a booking while the gate is closed. Closure is not transaction draining.
create or replace function app.require_disposable_public()
returns void language plpgsql volatile set search_path='' as $$
begin
  if not coalesce((select disposable or (staging_enabled
      and staging_until>clock_timestamp() and staging_until<=clock_timestamp()+interval '24 hours')
    or (production_enabled and not disposable and not staging_enabled
      and production_origin=current_setting('app.public_origin',true)
      and production_site_id::text=current_setting('app.public_site_id',true)
      and production_project_ref=current_setting('app.public_project_ref',true))
    from app.public_booking_runtime where id),false) then
    raise exception 'PUBLIC_BOOKING_DISABLED' using errcode='PT503';
  end if;
end;$$;
revoke all on function app.require_disposable_public() from public,anon,authenticated,app_server,service_role;

create function app.audit_production_gate()
returns trigger language plpgsql set search_path='' as $$
begin
  if (old.production_enabled,old.production_origin,old.production_site_id,old.production_project_ref)
    is distinct from (new.production_enabled,new.production_origin,new.production_site_id,new.production_project_ref) then
    insert into public.audit_logs(actor_type,action,entity_type,before_data,after_data,request_id)
    values('system','public_production.configured','public_runtime',
      jsonb_build_object('enabled',old.production_enabled,'origin',old.production_origin,'site_id',old.production_site_id,'project_ref',old.production_project_ref),
      jsonb_build_object('enabled',new.production_enabled,'origin',new.production_origin,'site_id',new.production_site_id,'project_ref',new.production_project_ref,'database_role',session_user),
      app.current_request_id());
  end if;
  return new;
end;$$;
revoke all on function app.audit_production_gate() from public,anon,authenticated,app_server,service_role;
create trigger audit_production_gate after update on app.public_booking_runtime
for each row execute function app.audit_production_gate();
