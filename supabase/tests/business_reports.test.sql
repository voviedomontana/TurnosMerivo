begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) select ('0e000000-0000-4000-8000-00000000000'||n)::uuid,'report-'||n||'@example.test',now() from generate_series(1,3)n;
insert into public.businesses(id,slug,name,timezone) values('1e000000-0000-4000-8000-000000000001','report-alpha','Reports','America/Argentina/Buenos_Aires'),('1e000000-0000-4000-8000-000000000002','report-beta','Other','America/Argentina/Buenos_Aires');
insert into public.business_settings(business_id) values('1e000000-0000-4000-8000-000000000001'),('1e000000-0000-4000-8000-000000000002');
insert into public.business_members(id,business_id,user_id,role) values('2e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','0e000000-0000-4000-8000-000000000001','owner'),('2e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001','0e000000-0000-4000-8000-000000000002','barber'),('2e000000-0000-4000-8000-000000000003','1e000000-0000-4000-8000-000000000002','0e000000-0000-4000-8000-000000000003','owner');
insert into public.staff_members(id,business_id,member_id,display_name,sort_order) values('3e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','2e000000-0000-4000-8000-000000000002','Ana',1),('3e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001',null,'Beto',2),('3e000000-0000-4000-8000-000000000003','1e000000-0000-4000-8000-000000000002',null,'Ajeno',1);
-- Ana works Monday 2026-12-14 09:00-13:00 and 14:00-18:00 (480 min) with a 60 min block.
insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values('6e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','3e000000-0000-4000-8000-000000000001','2026-12-01','0e000000-0000-4000-8000-000000000001');
insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute) values('1e000000-0000-4000-8000-000000000001','6e000000-0000-4000-8000-000000000001',1,1,540,780),('1e000000-0000-4000-8000-000000000001','6e000000-0000-4000-8000-000000000001',2,1,840,1080);
insert into public.time_blocks(id,business_id,staff_member_id,starts_at,ends_at,kind) values('6e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001','3e000000-0000-4000-8000-000000000001','2026-12-14 16:00-03','2026-12-14 17:00-03','manual');
-- Business closed on Tuesday 2026-12-15 for everyone.
insert into public.schedule_exceptions(id,business_id,staff_member_id,local_date,kind,intervals) values('6e000000-0000-4000-8000-000000000003','1e000000-0000-4000-8000-000000000001',null,'2026-12-15','closed','[]');
insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('4e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','Secret Customer Name','1144445555','needs_review','NEVER EXPOSE'),('4e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000002','Other customer','1155556666','needs_review',null);
insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('5e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001','Corte',1000000,30,0),('5e000000-0000-4000-8000-000000000002','1e000000-0000-4000-8000-000000000001','Barba',500000,30,0),('5e000000-0000-4000-8000-000000000003','1e000000-0000-4000-8000-000000000002','Ajeno',999900,30,0);
-- n: staff, service, local start, status
create temp table fixture(n int, staff int, service int, starts timestamptz, cancelled boolean) on commit drop;
insert into fixture values(1,1,1,'2026-12-14 09:00-03',false),(2,1,1,'2026-12-14 10:00-03',false),(3,1,2,'2026-12-14 11:00-03',false),(4,2,1,'2026-12-14 12:00-03',false),(5,1,1,'2026-12-14 15:00-03',true),(6,1,1,'2026-12-16 09:00-03',false),(7,1,1,'2026-12-21 09:00-03',false);
insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,status,cancelled_at,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by)
select ('7e000000-0000-4000-8000-00000000000'||n)::uuid,'1e000000-0000-4000-8000-000000000001','4e000000-0000-4000-8000-000000000001',('3e000000-0000-4000-8000-00000000000'||staff)::uuid,('5e000000-0000-4000-8000-00000000000'||service)::uuid,case when cancelled then 'cancelled' else 'confirmed' end,case when cancelled then now() end,starts,starts+interval '30 minutes',starts+interval '30 minutes',case when service=1 then 'Corte' else 'Barba' end,case when service=1 then 1000000 else 500000 end,30,0,'0e000000-0000-4000-8000-000000000001' from fixture;
insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values('7e000000-0000-4000-8000-000000000009','1e000000-0000-4000-8000-000000000002','4e000000-0000-4000-8000-000000000002','3e000000-0000-4000-8000-000000000003','5e000000-0000-4000-8000-000000000003','2026-12-14 09:00-03','2026-12-14 09:30-03','2026-12-14 09:30-03','Ajeno',999900,30,0,'0e000000-0000-4000-8000-000000000003');
insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until,released_at)
select business_id,id,staff_member_id,1,starts_at,blocked_until,case when status='cancelled' then now() end from public.appointments where business_id in ('1e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000002');
insert into app.appointment_attendance(business_id,appointment_id,status,scheduled_start_at,arrived_at,started_at,completed_at,version,updated_by,updated_at) values
('1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000001','completed','2026-12-14 09:00-03','2026-12-14 09:00-03','2026-12-14 09:02-03','2026-12-14 09:30-03',1,'0e000000-0000-4000-8000-000000000001',now()),
('1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000002','absent','2026-12-14 10:00-03',null,null,null,1,'0e000000-0000-4000-8000-000000000001',now());
insert into app.public_attempts(id,business_id,secret_hash,expires_at) values('8e000000-0000-4000-8000-000000000001','1e000000-0000-4000-8000-000000000001',digest('synthetic-report-attempt','sha256'),now()+interval '1 day');
insert into public.appointment_events(business_id,appointment_id,version,event_type,actor_type,actor_attempt_id,after_data,request_id) values('1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000003',1,'created','public','8e000000-0000-4000-8000-000000000001','{}','9e000000-0000-4000-8000-000000000001');
insert into public.appointment_events(business_id,appointment_id,version,event_type,actor_user_id,actor_member_id,after_data,request_id) values('1e000000-0000-4000-8000-000000000001','7e000000-0000-4000-8000-000000000004',1,'created','0e000000-0000-4000-8000-000000000001','2e000000-0000-4000-8000-000000000001','{}','9e000000-0000-4000-8000-000000000002');
select ok(not has_function_privilege('anon','api.business_report(uuid,text,integer)','EXECUTE') and has_function_privilege('authenticated','api.business_report(uuid,text,integer)','EXECUTE'),'only authenticated may call the report');
select ok(not has_function_privilege('authenticated','app.staff_available_minutes(uuid,uuid,date,text)','EXECUTE'),'capacity helper is private');
select is(app.staff_available_minutes('1e000000-0000-4000-8000-000000000001','3e000000-0000-4000-8000-000000000001','2026-12-14','America/Argentina/Buenos_Aires'),420,'weekly plan minus a time block');
select is(app.staff_available_minutes('1e000000-0000-4000-8000-000000000001','3e000000-0000-4000-8000-000000000001','2026-12-15','America/Argentina/Buenos_Aires'),0,'business closure removes capacity');
select is(app.staff_available_minutes('1e000000-0000-4000-8000-000000000001','3e000000-0000-4000-8000-000000000002','2026-12-14','America/Argentina/Buenos_Aires'),0,'no plan means no capacity');
set local role authenticated;
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select set_config('test.r',api.business_report('1e000000-0000-4000-8000-000000000001','2026-12-14',7)::text,true);
create temp view r as select current_setting('test.r')::jsonb j;
select is((select j->'totals' from r),'{"absent":1,"online":1,"cancelled":1,"completed":1,"confirmed":5,"absent_cents":1000000,"booked_minutes":150,"completed_cents":1000000,"estimated_cents":3500000,"available_minutes":420}'::jsonb,'totals exclude cancelled, absent revenue and the next week');
select is((select jsonb_array_length(j->'by_day') from r),7,'one row per local day');
select is((select j->'by_day'->0 from r),'{"date":"2026-12-14","confirmed":4,"cancelled":1,"estimated_cents":2500000}'::jsonb,'daily totals');
select is((select j->'by_day'->2->>'confirmed' from r),'1','appointments grouped by local date');
select is((select j->'by_staff'->0 from r),'{"id":"3e000000-0000-4000-8000-000000000001","name":"Ana","absent":1,"completed":1,"confirmed":4,"booked_minutes":120,"estimated_cents":2500000,"available_minutes":420}'::jsonb,'per professional figures');
select is((select j->'by_staff'->1->>'available_minutes' from r),'0','professional without plan shows zero capacity');
select is((select j->'by_service'->0 from r),'{"name":"Corte","confirmed":4,"estimated_cents":3000000}'::jsonb,'services ranked by bookings');
select ok((select position('Secret Customer' in j::text)=0 and position('NEVER EXPOSE' in j::text)=0 and position('1144445555' in j::text)=0 and position('Ajeno' in j::text)=0 from r),'no customer data and no other tenant');
select is((api.business_report('1e000000-0000-4000-8000-000000000001','2026-12-21',1)->'totals'->>'confirmed'),'1','period boundaries are local dates');
select throws_ok($$select api.business_report('1e000000-0000-4000-8000-000000000001','2026-12-14',32)$$,'PT400','VALIDATION_ERROR','period is capped');
select throws_ok($$select api.business_report('1e000000-0000-4000-8000-000000000001','14/12/2026',7)$$,'PT400','VALIDATION_ERROR','date format validated');
select throws_ok($$select api.business_report('1e000000-0000-4000-8000-000000000002','2026-12-14',7)$$,'PT404','NOT_FOUND','other tenant hidden');
set local "request.jwt.claims"='{"aal":"aal1"}';
select throws_ok($$select api.business_report('1e000000-0000-4000-8000-000000000001','2026-12-14',7)$$,'PT403','MFA_REQUIRED','owner needs MFA');
set local "request.jwt.claim.sub"='0e000000-0000-4000-8000-000000000002';
select throws_ok($$select api.business_report('1e000000-0000-4000-8000-000000000001','2026-12-14',7)$$,'PT403','FORBIDDEN','barber cannot read business reports');
reset role;
select * from finish();
rollback;
