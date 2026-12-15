begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) select ('0c000000-0000-4000-8000-00000000000'||n)::uuid,'own-hours-'||n||'@example.test',now() from generate_series(1,4)n;
insert into public.businesses(id,slug,name) values('1c000000-0000-4000-8000-000000000001','own-hours-alpha','Own hours A'),('1c000000-0000-4000-8000-000000000002','own-hours-beta','Own hours B');
insert into public.business_settings(business_id,barber_can_edit_availability) values('1c000000-0000-4000-8000-000000000001',true),('1c000000-0000-4000-8000-000000000002',true);
insert into public.business_members(id,business_id,user_id,role) values
('2c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000001','0c000000-0000-4000-8000-000000000001','owner'),
('2c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000001','0c000000-0000-4000-8000-000000000002','barber'),
('2c000000-0000-4000-8000-000000000003','1c000000-0000-4000-8000-000000000001','0c000000-0000-4000-8000-000000000003','barber'),
('2c000000-0000-4000-8000-000000000004','1c000000-0000-4000-8000-000000000002','0c000000-0000-4000-8000-000000000004','owner');
insert into public.staff_members(id,business_id,member_id,display_name) values
('3c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000001','2c000000-0000-4000-8000-000000000002','Own staff'),
('3c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000001','2c000000-0000-4000-8000-000000000003','Other staff');
select set_config('test.own_day',((clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date+1)::text,true);
create function pg_temp.own_write(kind text,id uuid,data jsonb,v integer,k uuid default gen_random_uuid(),staff uuid default '3c000000-0000-4000-8000-000000000001',action text default 'save') returns jsonb language sql as $$
select api.write_schedule('1c000000-0000-4000-8000-000000000001',staff,kind,id,action,data,k,v);$$;
grant execute on function pg_temp.own_write(text,uuid,jsonb,integer,uuid,uuid,text) to authenticated;
select set_config('test.own_payload',jsonb_build_object('effective_from',current_setting('test.own_day'),'intervals',(select jsonb_agg(jsonb_build_object('weekday',n,'start_minute',540,'end_minute',1080)) from generate_series(1,7)n))::text,true);
set local role authenticated;set local "request.jwt.claim.sub"='0c000000-0000-4000-8000-000000000002';set local "request.jwt.claims"='{"aal":"aal1"}';
select is(api.read_schedule('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001')->>'can_manage','true','linked barber can manage own hours');
select is(api.read_schedule('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001')->>'can_manage_global','false','barber cannot manage global closures');
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),'{}',null,gen_random_uuid(),'3c000000-0000-4000-8000-000000000002')$$,'PT404','NOT_FOUND','colleague denied before payload or versions');
select throws_ok($$select pg_temp.own_write('exception',gen_random_uuid(),'{}',null,gen_random_uuid(),null)$$,'PT403','FORBIDDEN','global write denied before payload');
select throws_ok($$select pg_temp.own_write('plan','5c000000-0000-4000-8000-000000000001',current_setting('test.own_payload')::jsonb,null)$$,'PT428','PRECONDITION_REQUIRED','own edit requires version');
select is(pg_temp.own_write('plan','5c000000-0000-4000-8000-000000000001',current_setting('test.own_payload')::jsonb,1,'6c000000-0000-4000-8000-000000000001')->>'version','2','barber saves own split-capable plan');
select is(pg_temp.own_write('plan','5c000000-0000-4000-8000-000000000001',current_setting('test.own_payload')::jsonb,1,'6c000000-0000-4000-8000-000000000001')->>'version','2','authorized replay has no new plan');
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),current_setting('test.own_payload')::jsonb,1,'6c000000-0000-4000-8000-000000000001')$$,'PT409','IDEMPOTENCY_KEY_REUSED','key cannot change intent');
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),current_setting('test.own_payload')::jsonb,1)$$,'PT412','PRECONDITION_FAILED','stale staff version rejected');
select is(pg_temp.own_write('exception','5c000000-0000-4000-8000-000000000002',jsonb_build_object('date',current_setting('test.own_day'),'kind','custom_hours','intervals','[{"start_minute":600,"end_minute":660}]'::jsonb),2)->>'version','3','barber saves own exception');
select is(pg_temp.own_write('exception','5c000000-0000-4000-8000-000000000002','{}',3,gen_random_uuid(),'3c000000-0000-4000-8000-000000000001','archive')->>'version','4','barber retires own exception');
reset role;
insert into public.schedule_exceptions(id,business_id,local_date,kind,intervals,reason) values('5c000000-0000-4000-8000-000000000003','1c000000-0000-4000-8000-000000000001',current_setting('test.own_day')::date,'closed','[]','PRIVATE GLOBAL REASON');
set local role authenticated;
select ok(not (api.read_schedule('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001')->'exceptions'->0 ? 'reason'),'global reasons stay private');
select throws_ok($$select pg_temp.own_write('exception','5c000000-0000-4000-8000-000000000003','{}',4,gen_random_uuid(),'3c000000-0000-4000-8000-000000000001','archive')$$,'PT404','NOT_FOUND','global ID cannot be disguised as personal');
reset role;
delete from public.schedule_exceptions where id='5c000000-0000-4000-8000-000000000003';
insert into public.customers(id,business_id,full_name) values('4c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000001','Booked customer');
insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('4c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000001','Corte',1000,30,0);
insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by)
values('7c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000001','4c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001','4c000000-0000-4000-8000-000000000002',app.schedule_instant(current_setting('test.own_day')::date,600,'America/Argentina/Buenos_Aires'),now(),now(),'Corte',1000,30,0,'0c000000-0000-4000-8000-000000000001');
insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where id='7c000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),jsonb_build_object('effective_from',current_setting('test.own_day'),'intervals','[]'::jsonb),4)$$,'PT409','APPOINTMENTS_AFFECTED','own edit cannot invalidate confirmed appointments');
reset role;
select is((select version from public.staff_members where id='3c000000-0000-4000-8000-000000000001'),4,'failed edit rolls version back');
select is((select count(*) from public.staff_working_plans where staff_member_id='3c000000-0000-4000-8000-000000000001' and superseded_at is null),1::bigint,'failed edit rolls plan supersession back');
-- Own time blocks: the linked barber blocks and frees their own hours only.
set local role authenticated;
select throws_ok($$select pg_temp.own_write('block',gen_random_uuid(),jsonb_build_object('start_date',current_setting('test.own_day'),'start_minute',570,'end_date',current_setting('test.own_day'),'end_minute',660,'kind','manual'),4)$$,'PT409','APPOINTMENTS_AFFECTED','own block cannot cover a confirmed appointment');
select is(pg_temp.own_write('block','5c000000-0000-4000-8000-000000000004',jsonb_build_object('start_date',current_setting('test.own_day'),'start_minute',720,'end_date',current_setting('test.own_day'),'end_minute',780,'kind','manual','reason','Trámite personal'),4)->>'version','5','barber blocks own free hour');
select ok(exists(select 1 from jsonb_array_elements(api.read_schedule('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001')->'blocks') x where x->>'id'='5c000000-0000-4000-8000-000000000004' and x->>'staff_id'='3c000000-0000-4000-8000-000000000001'),'block is scoped to the own professional');
reset role;
select ok(not app.appointment_time_allowed('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001',app.schedule_instant(current_setting('test.own_day')::date,720,'America/Argentina/Buenos_Aires'),30,0,false),'blocked hour is no longer bookable');
set local role authenticated;
select throws_ok($$select pg_temp.own_write('block',gen_random_uuid(),jsonb_build_object('start_date',current_setting('test.own_day'),'start_minute',720,'end_date',current_setting('test.own_day'),'end_minute',780,'kind','manual'),null,gen_random_uuid(),'3c000000-0000-4000-8000-000000000002')$$,'PT404','NOT_FOUND','barber cannot block a colleague');
select throws_ok($$select pg_temp.own_write('block',gen_random_uuid(),jsonb_build_object('start_date',current_setting('test.own_day'),'start_minute',720,'end_date',current_setting('test.own_day'),'end_minute',780,'kind','manual'),null,gen_random_uuid(),null)$$,'PT403','FORBIDDEN','barber cannot block the whole business');
select is(pg_temp.own_write('block','5c000000-0000-4000-8000-000000000004','{}',5,gen_random_uuid(),'3c000000-0000-4000-8000-000000000001','archive')->>'version','6','barber frees own block');
reset role;
select ok(app.appointment_time_allowed('1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000001',app.schedule_instant(current_setting('test.own_day')::date,720,'America/Argentina/Buenos_Aires'),30,0,false),'freed hour is bookable again');
insert into public.time_blocks(id,business_id,staff_member_id,starts_at,ends_at,kind) values('5c000000-0000-4000-8000-000000000005','1c000000-0000-4000-8000-000000000001','3c000000-0000-4000-8000-000000000002',now()+interval '3 days',now()+interval '3 days 1 hour','manual');
set local role authenticated;
select throws_ok($$select pg_temp.own_write('block','5c000000-0000-4000-8000-000000000005','{}',6,gen_random_uuid(),'3c000000-0000-4000-8000-000000000001','archive')$$,'PT404','NOT_FOUND','colleague block cannot be freed through own profile');
reset role;
select is((select count(*) from public.audit_logs where business_id='1c000000-0000-4000-8000-000000000001' and actor_user_id='0c000000-0000-4000-8000-000000000002' and action in ('schedule.block.save','schedule.block.archive')),2::bigint,'own blocks are audited');
update public.business_members set status='suspended' where id='2c000000-0000-4000-8000-000000000002';
set local role authenticated;
select throws_ok($$select pg_temp.own_write('plan','5c000000-0000-4000-8000-000000000001',current_setting('test.own_payload')::jsonb,1,'6c000000-0000-4000-8000-000000000001')$$,'PT404','NOT_FOUND','revoked barber cannot replay old results');
reset role;
update public.business_members set status='active' where id='2c000000-0000-4000-8000-000000000002';
update public.staff_members set active=false where id='3c000000-0000-4000-8000-000000000001';
set local role authenticated;
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),current_setting('test.own_payload')::jsonb,6)$$,'PT404','NOT_FOUND','inactive staff cannot self-manage');
set local "request.jwt.claim.sub"='0c000000-0000-4000-8000-000000000004';set local "request.jwt.claims"='{"aal":"aal2"}';
select throws_ok($$select pg_temp.own_write('plan',gen_random_uuid(),current_setting('test.own_payload')::jsonb,5)$$,'PT404','NOT_FOUND','other tenant denied');
reset role;
select ok(not has_function_privilege('authenticated','app.lock_schedule_business(uuid,uuid)','EXECUTE'),'root helper not exposed');
select ok(not has_function_privilege('app_server','api.write_schedule(uuid,uuid,text,uuid,text,jsonb,uuid,integer)','EXECUTE'),'technical role still cannot write schedules');
set constraints all immediate;
select pass('booking occupancy unchanged by failed own-hours edit');
select * from finish();
rollback;
