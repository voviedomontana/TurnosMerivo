begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) select ('0e000000-0000-4000-8000-00000000000'||n)::uuid,'notices-'||n||'@example.test',now() from generate_series(1,5)n;
insert into public.businesses(id,slug,name) values('1e000000-0000-4000-8000-000000000001','notices-alpha','Notices A'),('1e000000-0000-4000-8000-000000000002','notices-beta','Notices B');
insert into public.business_settings(business_id) values('1e000000-0000-4000-8000-000000000001'),('1e000000-0000-4000-8000-000000000002');
insert into public.business_members(id,business_id,user_id,role) select ('2e000000-0000-4000-8000-00000000000'||n)::uuid,'1e000000-0000-4000-8000-000000000001',('0e000000-0000-4000-8000-00000000000'||n)::uuid,case when n=1 then 'owner' when n=2 then 'admin' else 'barber' end from generate_series(1,4)n;
insert into public.business_members(business_id,user_id,role) values('1e000000-0000-4000-8000-000000000002','0e000000-0000-4000-8000-000000000005','owner');
insert into public.staff_members(id,business_id,member_id,display_name) values('3e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','2e000000-0000-4000-8000-000000000003','Barber one'),('3e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001','2e000000-0000-4000-8000-000000000004','Barber two');
insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('4e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','Synthetic notice client','1144445555','needs_review','NEVER EXPOSE PRIVATE NOTES');
insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('5e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','Corte',123456,30,0);
insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by)
select ('7e000000-0000-4000-8000-00000000000'||n)::uuid,'1e000000-0000-4000-8000-000000000001','4e000000-0000-4000-8000-000000000001',case when n=2 then '3e000000-0000-4000-8000-000000000002'::uuid else '3e000000-0000-4000-8000-000000000001'::uuid end,'5e000000-0000-4000-8000-000000000001',now()+make_interval(days=>n),now()+make_interval(days=>n,mins=>30),now()+make_interval(days=>n,mins=>30),'Corte',123456,30,0,'0e000000-0000-4000-8000-000000000001' from generate_series(1,3)n;
-- e1/e2/e4 by the admin, e3 (reschedule with a private reason) by the owner; e4 is older than 30 days.
insert into public.appointment_events(id,business_id,appointment_id,version,event_type,actor_user_id,actor_member_id,reason,before_data,after_data,request_id,created_at) values
('6e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000001',1,'created','0e000000-0000-4000-8000-000000000002','2e000000-0000-4000-8000-000000000002',null,null,jsonb_build_object('starts_at',now()+interval '1 day'),gen_random_uuid(),now()-interval '2 hours'),
('6e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000002',1,'created','0e000000-0000-4000-8000-000000000002','2e000000-0000-4000-8000-000000000002',null,null,jsonb_build_object('starts_at',now()+interval '2 days'),gen_random_uuid(),now()-interval '1 hour'),
('6e000000-0000-4000-8000-000000000003','1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000001',2,'rescheduled','0e000000-0000-4000-8000-000000000001','2e000000-0000-4000-8000-000000000001','PRIVATE RESCHEDULE REASON',jsonb_build_object('starts_at','2026-12-01T13:00:00Z'),jsonb_build_object('starts_at',now()+interval '1 day'),gen_random_uuid(),now()-interval '30 minutes'),
('6e000000-0000-4000-8000-000000000004','1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000003',1,'created','0e000000-0000-4000-8000-000000000002','2e000000-0000-4000-8000-000000000002',null,null,jsonb_build_object('starts_at',now()+interval '3 days'),gen_random_uuid(),now()-interval '40 days');
create function pg_temp.ids(p jsonb) returns text language sql as $$ select coalesce(string_agg(right(x->>'id',1),',' order by ord),'') from jsonb_array_elements(p->'data') with ordinality t(x,ord) $$;
grant execute on function pg_temp.ids(jsonb) to authenticated;
select ok((select relrowsecurity and relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relname='staff_notice_reads'),'notice reads force RLS');
select ok(not exists(select 1 from unnest(array['anon','authenticated','app_server','service_role']) r where has_table_privilege(r,'app.staff_notice_reads','SELECT,INSERT,UPDATE,DELETE')),'notice reads have no runtime table grants');
select ok(not exists(select 1 from unnest(array['anon','app_server','service_role']) r cross join unnest(array['api.list_staff_notices(uuid,integer,timestamptz,uuid)','api.staff_notice_unread_count(uuid)','api.mark_staff_notices_read(uuid,timestamptz)']) f where has_function_privilege(r,f,'EXECUTE')),'anonymous and technical roles cannot call notices');
select ok(not has_function_privilege('authenticated','app.visible_staff_notices(uuid,public.business_members)','EXECUTE'),'visibility helper is private');
set local role authenticated;
select throws_ok($$select api.list_staff_notices('1e000000-0000-4000-8000-000000000001')$$,'PT401','UNAUTHENTICATED','missing identity denied');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal1"}';
select throws_ok($$select api.staff_notice_unread_count('1e000000-0000-4000-8000-000000000001')$$,'PT403','MFA_REQUIRED','owner MFA enforced');
set local "request.jwt.claims"='{"aal":"aal2"}';
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')),'2,1','owner sees business notices newest first, without own actions or older than 30 days');
select ok((select bool_and((x->>'unread')::boolean and x->>'origin'='team') from jsonb_array_elements(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')->'data') x),'unseen team notices are unread');
select ok(not (api.list_staff_notices('1e000000-0000-4000-8000-000000000001')::text ~ '1144445555|NEVER EXPOSE|PRIVATE RESCHEDULE|123456|phone_raw|private_notes|reason|price'),'projection excludes contacts, notes, reasons and prices');
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001',1)),'2','page size respected');
select set_config('test.next',(api.list_staff_notices('1e000000-0000-4000-8000-000000000001',1)->'page'->'next')::text,true);
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001',1,(current_setting('test.next')::jsonb->>'before')::timestamptz,(current_setting('test.next')::jsonb->>'before_id')::uuid)),'1','keyset advances to older notices');
select throws_ok($$select api.list_staff_notices('1e000000-0000-4000-8000-000000000001',0)$$,'PT400','VALIDATION_ERROR','page size bounded');
select throws_ok($$select api.list_staff_notices('1e000000-0000-4000-8000-000000000001',10,now(),null)$$,'PT400','VALIDATION_ERROR','incomplete cursor rejected');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000002';
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')),'3','admin sees the owner reschedule only');
select is(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')->'data'->0->>'previous_starts_at','2026-12-01T13:00:00Z','reschedule keeps previous time');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000003';set local "request.jwt.claims"='{"aal":"aal1"}';
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')),'3,1','barber sees only notices of their linked staff');
select is(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')->'data'->0->>'customer_name','Synthetic notice client','barber sees the customer name as in attendance');
select is(api.staff_notice_unread_count('1e000000-0000-4000-8000-000000000001')->>'unread','2','barber unread count');
select ok((api.mark_staff_notices_read('1e000000-0000-4000-8000-000000000001',now()+interval '1 day')->>'last_seen_at')::timestamptz<=clock_timestamp(),'read marker never passes the server clock');
select is(api.staff_notice_unread_count('1e000000-0000-4000-8000-000000000001')->>'unread','0','marking read clears unread');
select ok((api.mark_staff_notices_read('1e000000-0000-4000-8000-000000000001',now()-interval '1 day')->>'last_seen_at')::timestamptz>now()-interval '1 minute','read marker never moves backwards');
select ok(not (api.list_staff_notices('1e000000-0000-4000-8000-000000000001')->'data'->0->>'unread')::boolean,'seen notices are no longer unread');
select throws_ok($$select api.mark_staff_notices_read('1e000000-0000-4000-8000-000000000001','infinity')$$,'PT400','VALIDATION_ERROR','infinite marker rejected');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000004';
select is(pg_temp.ids(api.list_staff_notices('1e000000-0000-4000-8000-000000000001')),'2','second barber sees only their own appointment');
select is(api.staff_notice_unread_count('1e000000-0000-4000-8000-000000000001')->>'unread','1','reads are per person');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000005';set local "request.jwt.claims"='{"aal":"aal2"}';
select throws_ok($$select api.list_staff_notices('1e000000-0000-4000-8000-000000000001')$$,'PT404','NOT_FOUND','other tenant denied');
select throws_ok($$select api.mark_staff_notices_read('1e000000-0000-4000-8000-000000000001',now())$$,'PT404','NOT_FOUND','other tenant cannot write a marker');
select is(api.list_staff_notices('1e000000-0000-4000-8000-000000000002')->'data','[]'::jsonb,'other tenant sees only its own empty feed');
reset role;
select is((select count(*) from app.staff_notice_reads),1::bigint,'only the barber stored a marker');
select * from finish();
rollback;
