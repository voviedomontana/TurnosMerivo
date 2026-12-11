begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,email_confirmed_at) values
 ('0f700000-0000-4000-8000-000000000001','promo-owner@example.test',now()),
 ('0f700000-0000-4000-8000-000000000002','promo-barber@example.test',now()),
 ('0f700000-0000-4000-8000-000000000003','promo-other@example.test',now());
insert into public.businesses(id,slug,name) values('1f700000-0000-4000-8000-000000000001','promo-fixture','Promotion fixture'),('1f700000-0000-4000-8000-000000000002','promo-foreign','Foreign fixture');
insert into public.business_settings(business_id,min_notice_minutes) values('1f700000-0000-4000-8000-000000000001',0),('1f700000-0000-4000-8000-000000000002',0);
insert into public.business_members(business_id,user_id,role) values
 ('1f700000-0000-4000-8000-000000000001','0f700000-0000-4000-8000-000000000001','owner'),
 ('1f700000-0000-4000-8000-000000000001','0f700000-0000-4000-8000-000000000002','barber'),
 ('1f700000-0000-4000-8000-000000000002','0f700000-0000-4000-8000-000000000003','owner');
insert into public.services(id,business_id,name,price_cents,duration_minutes,promotion_price_cents,promotion_starts_at,promotion_ends_at)
 values('5f700000-0000-4000-8000-000000000001','1f700000-0000-4000-8000-000000000001','Synthetic service',10000,30,7000,'2026-12-13T15:00:00Z','2026-12-13T23:00:00Z');
insert into public.staff_members(id,business_id,display_name) values('3f700000-0000-4000-8000-000000000001','1f700000-0000-4000-8000-000000000001','Synthetic professional');
insert into public.staff_services(business_id,staff_member_id,service_id) values('1f700000-0000-4000-8000-000000000001','3f700000-0000-4000-8000-000000000001','5f700000-0000-4000-8000-000000000001');
create function pg_temp.price(p_at timestamptz) returns jsonb language sql as $$select app.service_price('1f700000-0000-4000-8000-000000000001','3f700000-0000-4000-8000-000000000001','5f700000-0000-4000-8000-000000000001',p_at);$$;
select is((pg_temp.price('2026-12-13T14:59:59Z')->>'price_cents')::integer,10000,'before window uses regular price');
select is(pg_temp.price('2026-12-13T14:59:59Z')->>'promotion_state','scheduled','future promotion identified');
select is((pg_temp.price('2026-12-13T15:00:00Z')->>'price_cents')::integer,7000,'start is inclusive');
select is((pg_temp.price('2026-12-13T19:59:59-03:00')->>'price_cents')::integer,7000,'business zone maps to active window');
select is((pg_temp.price('2026-12-13T20:00:00-03:00')->>'price_cents')::integer,10000,'end is exclusive');
select is(pg_temp.price('2026-12-14T00:00:00Z')->>'promotion_state','expired','expired promotion cannot price a new booking');
select ok(not exists(select 1 from unnest(array['anon','authenticated','app_server','service_role']) r where has_function_privilege(r,'app.service_price(uuid,uuid,uuid,timestamptz)','EXECUTE') or has_function_privilege(r,'app.service_promotion_payload(jsonb)','EXECUTE')),'private pricing helpers have no application execute');
select throws_ok($$select app.service_price('1f700000-0000-4000-8000-000000000002',null,'5f700000-0000-4000-8000-000000000001',now())$$,'PT404','NOT_FOUND','pricing cannot cross tenants');
select throws_ok($$update public.services set promotion_ends_at=null where id='5f700000-0000-4000-8000-000000000001'$$,'23514',null,'database rejects incomplete promotion');
select throws_ok($$update public.services set promotion_price_cents=10000 where id='5f700000-0000-4000-8000-000000000001'$$,'23514',null,'discount must be below habitual price');
select throws_ok($$update public.services set promotion_ends_at='infinity' where id='5f700000-0000-4000-8000-000000000001'$$,'23514',null,'unbounded expiry rejected');
update public.staff_services set price_override_cents=12000 where business_id='1f700000-0000-4000-8000-000000000001';
select is((pg_temp.price('2026-12-13T16:00:00Z')->>'price_cents')::integer,12000,'explicit professional override preserves precedence');
select is(pg_temp.price('2026-12-13T16:00:00Z')->>'promotion_state','override','override does not advertise an inapplicable discount');
update public.staff_services set price_override_cents=null where business_id='1f700000-0000-4000-8000-000000000001';
select ok(not (app.catalog_payload('service','{"name":"Legacy","price_cents":10000,"duration_minutes":30}') ? 'promotion_price_cents'),'legacy canonical payload has no added promotion key');
select throws_ok($$select app.catalog_payload('service','{"name":"Bad","price_cents":10000,"duration_minutes":30,"promotion_price_cents":7000}')$$,'PT400','VALIDATION_ERROR','partial payload rejected');
select throws_ok($$select app.catalog_payload('service','{"name":"Bad","price_cents":10000,"duration_minutes":30,"promotion_price_cents":7000,"promotion_starts_at":"2026-12-13T12:00","promotion_ends_at":"2026-12-13T20:00"}')$$,'PT400','VALIDATION_ERROR','API timestamps require explicit offset');
set local role authenticated;set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000002';set local "request.jwt.claims"='{"aal":"aal1"}';
select throws_ok($$select api.write_catalog('1f700000-0000-4000-8000-000000000001','service','5f700000-0000-4000-8000-000000000001','update','{}',gen_random_uuid(),1)$$,'PT403','FORBIDDEN','barber cannot configure promotions');
set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000003';set local "request.jwt.claims"='{"aal":"aal2"}';
select throws_ok($$select api.list_catalog('1f700000-0000-4000-8000-000000000001')$$,'PT404','NOT_FOUND','foreign owner cannot read promotion administration');
set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal1"}';
select throws_ok($$select api.list_catalog('1f700000-0000-4000-8000-000000000001')$$,'PT403','MFA_REQUIRED','owner still requires MFA');
set local "request.jwt.claims"='{"aal":"aal2"}';
select is(api.list_catalog('1f700000-0000-4000-8000-000000000001')->>'pricing_version','2','catalog advertises supported promotion contract');
select is(api.list_catalog('1f700000-0000-4000-8000-000000000001')->>'timezone','America/Argentina/Buenos_Aires','form receives authorized business timezone');
reset role;
-- Current window is synthetic and relative to the database clock.
update public.services set promotion_starts_at=clock_timestamp()-interval '1 hour',promotion_ends_at=clock_timestamp()+interval '1 hour' where id='5f700000-0000-4000-8000-000000000001';
insert into public.customers(id,business_id,full_name) values('4f700000-0000-4000-8000-000000000001','1f700000-0000-4000-8000-000000000001','Synthetic customer');
insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values('6f700000-0000-4000-8000-000000000001','1f700000-0000-4000-8000-000000000001','3f700000-0000-4000-8000-000000000001',current_date,'0f700000-0000-4000-8000-000000000001');
insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute) select '1f700000-0000-4000-8000-000000000001','6f700000-0000-4000-8000-000000000001',n,n,540,1200 from generate_series(1,7)n;
select set_config('promo.data',jsonb_build_object('customer_id','4f700000-0000-4000-8000-000000000001','staff_id','3f700000-0000-4000-8000-000000000001','service_id','5f700000-0000-4000-8000-000000000001','expected_price_cents',7000,'starts_at',to_char(app.schedule_instant(current_date+1,600,'America/Argentina/Buenos_Aires') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'context_versions',jsonb_build_object('staff',1,'service',(select version from public.services where id='5f700000-0000-4000-8000-000000000001'),'customer',1,'calendar',1,'settings',1,'business',1))::text,true);
set local role authenticated;set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select is(api.manage_appointment('1f700000-0000-4000-8000-000000000001','create','7f700000-0000-4000-8000-000000000001',current_setting('promo.data')::jsonb,'8f700000-0000-4000-8000-000000000001',null)->>'version','1','current promotion creates a future appointment');
select is((api.read_appointment('1f700000-0000-4000-8000-000000000001','7f700000-0000-4000-8000-000000000001')->>'price_cents')::integer,7000,'confirmed snapshot is promotional price');
reset role;
update public.services set promotion_ends_at=clock_timestamp()-interval '1 second' where id='5f700000-0000-4000-8000-000000000001';
set local role authenticated;set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select is(api.manage_appointment('1f700000-0000-4000-8000-000000000001','create','7f700000-0000-4000-8000-000000000001',current_setting('promo.data')::jsonb,'8f700000-0000-4000-8000-000000000001',null)->>'version','1','authorized replay after expiry preserves original result');
select throws_ok($$select api.manage_appointment('1f700000-0000-4000-8000-000000000001','create',gen_random_uuid(),current_setting('promo.data')::jsonb||jsonb_build_object('starts_at',to_char((current_setting('promo.data')::jsonb->>'starts_at')::timestamptz+interval '1 hour','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'context_versions',jsonb_build_object('staff',1,'service',3,'customer',1,'calendar',1,'settings',1,'business',1)),gen_random_uuid(),null)$$,'PT412','PRECONDITION_FAILED','stale promotional amount cannot silently charge regular price');
reset role;
select is((select count(*) from public.appointments where business_id='1f700000-0000-4000-8000-000000000001'),1::bigint,'failed repricing rolls back appointment');
select is((select count(*) from public.appointment_events where business_id='1f700000-0000-4000-8000-000000000001'),1::bigint,'failed repricing rolls back events');
select is((select count(*) from app.appointment_outbox where business_id='1f700000-0000-4000-8000-000000000001'),1::bigint,'failed repricing rolls back outbox');
select is((select count(*) from app.appointment_requests where business_id='1f700000-0000-4000-8000-000000000001'),1::bigint,'replay and rejected write do not duplicate ledger');
select is((select price_cents_snapshot from public.appointments where id='7f700000-0000-4000-8000-000000000001'),7000,'expiration never rewrites historical snapshot');
set local role authenticated;set local "request.jwt.claim.sub"='0f700000-0000-4000-8000-000000000001';set local "request.jwt.claims"='{"aal":"aal2"}';
select is(api.manage_appointment('1f700000-0000-4000-8000-000000000001','reschedule','7f700000-0000-4000-8000-000000000001',jsonb_build_object('starts_at',to_char((current_setting('promo.data')::jsonb->>'starts_at')::timestamptz+interval '2 hours','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'context_versions',jsonb_build_object('staff',1,'calendar',1,'settings',1,'business',1)),gen_random_uuid(),1)->>'version','2','reprogramming works after the promotion expires');
select is((api.read_appointment('1f700000-0000-4000-8000-000000000001','7f700000-0000-4000-8000-000000000001')->>'price_cents')::integer,7000,'reprogramming preserves promotional snapshot');
select is(api.manage_appointment('1f700000-0000-4000-8000-000000000001','cancel','7f700000-0000-4000-8000-000000000001','{}',gen_random_uuid(),2)->>'version','3','cancellation still works after promotion expiry');
reset role;
select is((select price_cents_snapshot from public.appointments where id='7f700000-0000-4000-8000-000000000001'),7000,'cancellation preserves promotional snapshot');
select * from finish();
rollback;
