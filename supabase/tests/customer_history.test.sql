begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) select ('0d100000-0000-4000-8000-00000000000'||n)::uuid,'history-'||n||'@example.test',now() from generate_series(1,3)n;
insert into public.businesses(id,slug,name) values('1d100000-0000-4000-8000-000000000001','history-alpha','History'),('1d100000-0000-4000-8000-000000000002','history-beta','Other');
insert into public.business_settings(business_id) values('1d100000-0000-4000-8000-000000000001'),('1d100000-0000-4000-8000-000000000002');
insert into public.business_members(id,business_id,user_id,role) values('2d100000-0000-4000-8000-000000000001','1d100000-0000-4000-8000-000000000001','0d100000-0000-4000-8000-000000000001','owner'),('2d100000-0000-4000-8000-000000000002','1d100000-0000-4000-8000-000000000001','0d100000-0000-4000-8000-000000000002','barber'),('2d100000-0000-4000-8000-000000000003','1d100000-0000-4000-8000-000000000002','0d100000-0000-4000-8000-000000000003','owner');
insert into public.staff_members(id,business_id,member_id,display_name) values('3d100000-0000-4000-8000-000000000001','1d100000-0000-4000-8000-000000000001','2d100000-0000-4000-8000-000000000002','Ana'),('3d100000-0000-4000-8000-000000000002','1d100000-0000-4000-8000-000000000001',null,'Beto');
insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('4d100000-0000-4000-8000-000000000001','1d100000-0000-4000-8000-000000000001','Cliente historial','1144447777','needs_review','PRIVATE HISTORY NOTE'),('4d100000-0000-4000-8000-000000000002','1d100000-0000-4000-8000-000000000001','Otro cliente','1144446666','needs_review',null),('4d100000-0000-4000-8000-000000000003','1d100000-0000-4000-8000-000000000001','Sin turnos','1144445555','needs_review',null);
insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('5d100000-0000-4000-8000-000000000001','1d100000-0000-4000-8000-000000000001','Corte',1000000,30,0),('5d100000-0000-4000-8000-000000000002','1d100000-0000-4000-8000-000000000001','Barba',500000,30,0);
-- n, customer, staff, service, days from now, cancelled
create temp table fx(n int, c int, st int, sv int, d int, x boolean) on commit drop;
insert into fx values(1,1,1,1,-40,false),(2,1,1,1,-20,false),(3,1,2,2,-10,false),(4,1,1,1,-5,true),(5,1,2,1,3,false),(6,2,1,1,-3,false),(7,1,1,2,-2,false);
insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,status,cancelled_at,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by)
select ('7d100000-0000-4000-8000-00000000000'||n)::uuid,'1d100000-0000-4000-8000-000000000001',('4d100000-0000-4000-8000-00000000000'||c)::uuid,('3d100000-0000-4000-8000-00000000000'||st)::uuid,('5d100000-0000-4000-8000-00000000000'||sv)::uuid,case when x then 'cancelled' else 'confirmed' end,case when x then now() end,date_trunc('hour',now())+make_interval(days=>d),date_trunc('hour',now())+make_interval(days=>d)+interval '30 minutes',date_trunc('hour',now())+make_interval(days=>d)+interval '30 minutes',case when sv=1 then 'Corte' else 'Barba' end,case when sv=1 then 1000000 else 500000 end,30,0,'0d100000-0000-4000-8000-000000000001' from fx;
insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until,released_at)
select business_id,id,staff_member_id,1,starts_at,blocked_until,case when status='cancelled' then now() end from public.appointments where business_id='1d100000-0000-4000-8000-000000000001';
-- 1 completed, 2 absent, 3 arrived, 7 unmarked; a stale observation for an old time does not count.
insert into app.appointment_attendance(business_id,appointment_id,status,scheduled_start_at,arrived_at,started_at,completed_at,version,updated_by,updated_at)
select a.business_id,a.id,v.s,case when v.stale then a.starts_at-interval '1 day' else a.starts_at end,case when v.s in ('arrived','completed') then a.starts_at end,case when v.s='completed' then a.starts_at end,case when v.s='completed' then a.starts_at+interval '30 minutes' end,1,'0d100000-0000-4000-8000-000000000001',now()
from public.appointments a join (values(1,'completed',false),(2,'absent',false),(3,'arrived',false),(7,'absent',true)) v(n,s,stale) on a.id=('7d100000-0000-4000-8000-00000000000'||v.n)::uuid;
create function pg_temp.h(c int default 1, lim int default 20, b timestamptz default null, bid uuid default null) returns jsonb language sql as $$
select api.customer_history('1d100000-0000-4000-8000-000000000001',('4d100000-0000-4000-8000-00000000000'||c)::uuid,lim,b,bid);$$;
grant execute on function pg_temp.h(int,int,timestamptz,uuid) to authenticated;
select ok(not has_function_privilege('anon','api.customer_history(uuid,uuid,integer,timestamptz,uuid)','EXECUTE') and has_function_privilege('authenticated','api.customer_history(uuid,uuid,integer,timestamptz,uuid)','EXECUTE'),'only authenticated may call the history');
set local role authenticated;
set local "request.jwt.claim.sub"='0d100000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select set_config('test.h',pg_temp.h()::text,true);
select is((current_setting('test.h')::jsonb->'summary') - 'first_visit_at' - 'last_visit_at' - 'next','{"absent":1,"visits":3,"attended":2,"cancelled":1,"top_staff":"Ana","spent_cents":2000000,"top_service":"Barba"}'::jsonb,'summary counts attended, unmarked, absences and cancellations');
select is((current_setting('test.h')::jsonb->'summary'->>'last_visit_at')::timestamptz,date_trunc('hour',now())-interval '2 days','last visit ignores absences and future');
select is((current_setting('test.h')::jsonb->'summary'->>'first_visit_at')::timestamptz,date_trunc('hour',now())-interval '40 days','first visit');
select is(current_setting('test.h')::jsonb->'summary'->'next'->>'staff_name','Beto','next upcoming appointment');
select is(jsonb_array_length(current_setting('test.h')::jsonb->'data'),6,'only this customer, cancelled included');
select is(current_setting('test.h')::jsonb->'data'->0->>'id','7d100000-0000-4000-8000-000000000005','newest first');
select is((select string_agg(x->>'attendance',',') from jsonb_array_elements(current_setting('test.h')::jsonb->'data') x),'unmarked,unmarked,unmarked,arrived,absent,completed','attendance per visit; stale observation ignored');
select ok(position('PRIVATE HISTORY NOTE' in current_setting('test.h'))=0 and position('1144447777' in current_setting('test.h'))=0 and position('Otro cliente' in current_setting('test.h'))=0,'no notes, contacts or other customers');
select set_config('test.p1',pg_temp.h(1,4)::text,true);
select is(current_setting('test.p1')::jsonb->'page'->>'has_more','true','first page reports more');
select is(jsonb_array_length(pg_temp.h(1,4,(current_setting('test.p1')::jsonb->'page'->'next'->>'before')::timestamptz,(current_setting('test.p1')::jsonb->'page'->'next'->>'before_id')::uuid)->'data'),2,'keyset continues without repeats');
select is(pg_temp.h(3)->'summary'->>'visits','0','customer without appointments has an empty history');
select ok(pg_temp.h(3)->'summary'->'next'='null'::jsonb and pg_temp.h(3)->'data'='[]'::jsonb,'empty history has no next appointment');
select throws_ok($$select pg_temp.h(1,0)$$,'PT400','VALIDATION_ERROR','limit validated');
select throws_ok($$select pg_temp.h(1,5,now(),null)$$,'PT400','VALIDATION_ERROR','cursor needs both parts');
select throws_ok($$select api.customer_history('1d100000-0000-4000-8000-000000000001','4d100000-0000-4000-8000-000000000009',20,null,null)$$,'PT404','NOT_FOUND','unknown customer');
select throws_ok($$select api.customer_history('1d100000-0000-4000-8000-000000000002','4d100000-0000-4000-8000-000000000001',20,null,null)$$,'PT404','NOT_FOUND','other tenant hidden');
set local "request.jwt.claims"='{"aal":"aal1"}';
select throws_ok($$select pg_temp.h()$$,'PT403','MFA_REQUIRED','owner needs MFA');
set local "request.jwt.claim.sub"='0d100000-0000-4000-8000-000000000002';
select throws_ok($$select pg_temp.h()$$,'PT403','FORBIDDEN','barber cannot read customer history');
reset role;
update public.customers set deleted_at=now() where id='4d100000-0000-4000-8000-000000000001';
set local role authenticated;set local "request.jwt.claim.sub"='0d100000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select is(pg_temp.h()->'summary'->>'visits','3','archived customer keeps history');
reset role;
select * from finish();
rollback;
