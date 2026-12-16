begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
-- 1 platform owner, 2 admin A, 3 barber A, 4 second barber A, 5 outsider, 6 admin B
insert into auth.users(id,email,email_confirmed_at) select ('0d000000-0000-4000-8000-00000000000'||n)::uuid,'v2-'||n||'@example.test',now() from generate_series(1,6)n;
update public.users set full_name=(array['Dueño','Ana Admin','Beto','Caro','Extra','Admin B'])[right(id::text,1)::int] where email like 'v2-%';
create function pg_temp.act(n int,aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub','0d000000-0000-4000-8000-00000000000'||n,true),set_config('request.jwt.claims','{"aal":"'||aal||'"}',true) $$;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('0d000000-0000-4000-8000-00000000000'||n)::uuid $$;

-- Console -------------------------------------------------------------------
insert into public.platform_admins(user_id) values(pg_temp.u(1));
select pg_temp.act(1,'aal1');
select throws_ok($$select api.platform_overview()$$,'PT403','MFA_REQUIRED','console needs the authenticator');
select pg_temp.act(2);
select throws_ok($$select api.platform_overview()$$,'PT403','FORBIDDEN','other people cannot open the console');
select throws_ok($$select api.platform_save_business(null,'X','x-shop')$$,'PT403','FORBIDDEN','nor create businesses');
select throws_ok($$select api.platform_set_public('00000000-0000-4000-8000-000000000001',true)$$,'PT403','FORBIDDEN','nor open public pages');
select pg_temp.act(1);
create temp table ids as select (api.platform_save_business(null,'Alfa','v2-alfa')->>'id')::uuid as a,(api.platform_save_business(null,'Beta','v2-beta')->>'id')::uuid as b;
select throws_ok($$select api.platform_save_business(null,'Alfa 2','v2-alfa')$$,'PT409','SLUG_TAKEN','address is unique');
select is((select bool_or((b->>'public_page')::boolean) from jsonb_array_elements(api.platform_overview()->'businesses') b where b->>'slug' like 'v2-%'),false,'public pages start closed');
select lives_ok($$select api.platform_set_public((select a from ids),true)$$,'the owner opens one');
select is((select b->>'public_page' from jsonb_array_elements(api.platform_overview()->'businesses') b where b->>'slug'='v2-alfa'),'true','and sees it open');
select is((select count(*) from public.business_members where user_id=pg_temp.u(1) and role='owner' and status='active' and business_id in (select a from ids union select b from ids)),2::bigint,'owner gets every new business');
insert into public.services(id,business_id,name,duration_minutes,price_cents) select '2d000000-0000-4000-8000-000000000001',a,'Corte',30,10000 from ids;
select lives_ok($$select api.platform_set_access(pg_temp.u(2),(select a from ids),'admin')$$,'grant admin');
select lives_ok($$select api.platform_set_access(pg_temp.u(6),(select b from ids),'admin')$$,'grant admin B');
insert into public.staff_members(id,business_id,display_name) select '3d000000-0000-4000-8000-000000000004',a,'caro' from ids;
select lives_ok($$select api.platform_set_access(pg_temp.u(3),(select a from ids),'barber')$$,'grant barber');
select lives_ok($$select api.platform_set_access(pg_temp.u(4),(select a from ids),'barber')$$,'grant barber with existing profile');
select is((select count(*) from public.staff_members where business_id=(select a from ids)),2::bigint,'existing profile is linked, not duplicated');
select is((select count(*) from public.staff_services l join public.staff_members s on s.id=l.staff_member_id where s.display_name='Beto'),1::bigint,'new barber can be booked right away');
insert into public.staff_services(business_id,staff_member_id,service_id) select a,'3d000000-0000-4000-8000-000000000004','2d000000-0000-4000-8000-000000000001' from ids;
select is(jsonb_array_length(api.platform_overview()->'users')>=6,true,'overview lists users');
select pg_temp.act(2);
select throws_ok($$update public.business_members set role='admin' where user_id=pg_temp.u(3)$$,'PT403','FORBIDDEN','admin cannot change access');
create temp table t as select a as biz,b as other,(select id from public.staff_members where display_name='Beto') as beto,'3d000000-0000-4000-8000-000000000004'::uuid as caro,
  (clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date as today from ids;
grant select on t to authenticated;

insert into public.services(id,business_id,name,duration_minutes,price_cents) select '2d000000-0000-4000-8000-000000000002',biz,'Barba',20,5000 from t;
select is((select api.assign_service_to_team(biz,'2d000000-0000-4000-8000-000000000002') from t),2,'a new service reaches the whole team');
select is((select api.assign_service_to_team(biz,'2d000000-0000-4000-8000-000000000002') from t),0,'and only once');
select throws_ok($$select api.assign_service_to_team(other,'2d000000-0000-4000-8000-000000000002') from t$$,'PT404','NOT_FOUND','never across tenants');
delete from public.staff_services where service_id='2d000000-0000-4000-8000-000000000002';

-- Sign in: only owners need the authenticator --------------------------------
select pg_temp.act(2,'aal1');
select lives_ok($$select api.calendar(biz) from t$$,'admin works with just a password');
select lives_ok($$select api.list_members(biz) from t$$,'including administration');
select throws_ok($$update public.business_members set role='owner' where user_id=pg_temp.u(2)$$,'PT403','FORBIDDEN','but cannot become owner');
select throws_ok($$select api.platform_overview()$$,'PT403','FORBIDDEN','nor open the console');
select pg_temp.act(1,'aal1');
select throws_ok($$select api.calendar(biz) from t$$,'PT403','MFA_REQUIRED','the owner always needs the authenticator');
select throws_ok($$select api.list_members(biz) from t$$,'PT403','MFA_REQUIRED','in every screen');
select pg_temp.act(2);

-- Hours ---------------------------------------------------------------------
create function pg_temp.week(s int,e int) returns jsonb language sql as $$ select jsonb_build_object('intervals',jsonb_agg(jsonb_build_object('weekday',d,'start_minute',s,'end_minute',e))) from generate_series(1,7)d $$;
select is((select api.save_hours(biz,beto,'week',pg_temp.week(540,1080))->>'status' from t),'applied','admin hours apply at once');
select is((select api.save_hours(biz,caro,'week',pg_temp.week(540,1080))->>'status' from t),'applied','second barber hours');
select pg_temp.act(3,'aal1');
select is((select api.save_hours(biz,beto,'week',pg_temp.week(600,1080))->>'status' from t),'pending','barber proposes');
select is((select api.save_hours(biz,beto,'week',pg_temp.week(660,1080))->>'status' from t),'pending','barber proposes again');
select is((select api.pending_hours_count(biz) from t),1,'only the last proposal waits');
select throws_ok($$select api.save_hours(biz,caro,'week',pg_temp.week(600,1080)) from t$$,'PT404','NOT_FOUND','cannot touch a colleague');
select throws_ok($$select api.save_hours(biz,null,'day',jsonb_build_object('date',today+5,'intervals','[]'::jsonb)) from t$$,'PT403','FORBIDDEN','cannot close the shop');
select throws_ok($$select api.save_hours(biz,beto,'day',jsonb_build_object('date',today-1,'intervals','[]'::jsonb)) from t$$,'PT409','PAST_DATE','no past dates');
select throws_ok($$select api.save_hours(biz,beto,'block',jsonb_build_object('date',today+1,'start_minute',700,'end_minute',600)) from t$$,'PT400','VALIDATION_ERROR','inverted block');
select throws_ok($$select api.save_hours(biz,beto,'unblock','{"id":"nope"}') from t$$,'PT400','VALIDATION_ERROR','bad identifier');
select throws_ok($$select api.decide_hours(biz,(api.hours_overview(biz)->'requests'->0->>'id')::uuid,true) from t$$,'PT403','FORBIDDEN','barber cannot approve');
select is(api.calendar((select biz from t),(select (today+1)::text from t))->'staff'->0->'hours'->(select (today+1)::text from t)->0->>'start_minute','540','pending hours do not apply');
select pg_temp.act(6);
select throws_ok($$select api.hours_overview(biz) from t$$,'PT404','NOT_FOUND','other tenant is closed');
select pg_temp.act(2);
select is((select api.decide_hours(biz,(api.hours_overview(biz)->'requests'->0->>'id')::uuid,true)->>'status' from t),'applied','admin approves');
select throws_ok($$select api.decide_hours(biz,(api.hours_overview(biz)->'requests'->0->>'id')::uuid,true) from t$$,'PT409','ALREADY_DECIDED','only once');
select lives_ok($$select api.set_hours_approval(biz,false) from t$$,'admin may trust the team');
select pg_temp.act(3,'aal1');
select is((select api.save_hours(biz,beto,'day',jsonb_build_object('date',today+1,'intervals','[{"start_minute":540,"end_minute":1200}]'::jsonb))->>'status' from t),'applied','then barber applies directly');

-- Calendar ------------------------------------------------------------------
select is((select jsonb_array_length(api.calendar(biz,(today+1)::text)->'staff') from t),1,'barber sees only their column');
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000001',beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,600,null,'Juan Cliente','11 5555-1234') from t$$,'barber books with a name');
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000001',beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,600,null,'Juan Cliente','11 5555-1234') from t$$,'double tap is harmless');
select is((select count(*) from public.appointments),1::bigint,'a single appointment');
select throws_ok($$select api.calendar_book(biz,gen_random_uuid(),beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,615,null,'Otro',null) from t$$,'PT409','SLOT_TAKEN','no overlaps');
select throws_ok($$select api.calendar_book(biz,gen_random_uuid(),beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,1300,null,'Otro',null) from t$$,'PT409','OUTSIDE_HOURS','asks before booking outside hours');
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000002',beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,1300,null,'Otro',null,true) from t$$,'and allows it');
select throws_ok($$select api.calendar_book(biz,gen_random_uuid(),caro,'2d000000-0000-4000-8000-000000000001',(today+1)::text,660,null,'Otro',null) from t$$,'PT404','NOT_FOUND','barber cannot book for a colleague');
select throws_ok($$select api.calendar_book(biz,gen_random_uuid(),beto,'2d000000-0000-4000-8000-000000000001',(today-1)::text,660,null,'Otro',null) from t$$,'PT409','PAST_DATE','not in the past');
select throws_ok($$select api.calendar_book(biz,gen_random_uuid(),beto,'2d000000-0000-4000-8000-000000000001',(today+1)::text,700,null,'  ',null) from t$$,'PT400','CUSTOMER_REQUIRED','needs a name');
select throws_ok($$select api.calendar_move(biz,'4d000000-0000-4000-8000-000000000001',caro,(today+1)::text,600) from t$$,'PT404','NOT_FOUND','barber cannot hand over');
select pg_temp.act(2);
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000003',caro,'2d000000-0000-4000-8000-000000000001',(today+1)::text,600,null,'juan cliente','1155551234') from t$$,'admin books any column');
select is((select count(*) from public.customers where name_search='juan cliente'),1::bigint,'same person is not duplicated');
select is((select jsonb_array_length(api.calendar(biz,(today+1)::text)->'staff') from t),2,'admin sees one column each');
select is((select jsonb_array_length(api.calendar_customers(biz,'juan')) from t),1,'customer search');
select throws_ok($$select api.calendar_move(biz,'4d000000-0000-4000-8000-000000000003',beto,(today+1)::text,600) from t$$,'PT409','SLOT_TAKEN','moving respects busy slots');
select lives_ok($$select api.calendar_move(biz,'4d000000-0000-4000-8000-000000000003',beto,(today+1)::text,720) from t$$,'moves to another column');
select is((select staff_member_id from public.appointments where id='4d000000-0000-4000-8000-000000000003'),(select beto from t),'column changed');
select is((select staff_member_id from app.appointment_occupancy where appointment_id='4d000000-0000-4000-8000-000000000003' and released_at is null),(select beto from t),'occupancy follows');
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000003','attended') from t$$,'PT409','ATTENDANCE_NOT_STARTED','not before the day');
select lives_ok($$select api.calendar_cancel(biz,'4d000000-0000-4000-8000-000000000003') from t$$,'cancel');
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000004',caro,'2d000000-0000-4000-8000-000000000001',(today+1)::text,720,null,'Libre',null) from t$$,'slot is free again');
select is((select (api.save_hours(biz,null,'day',jsonb_build_object('date',today+1,'intervals','[]'::jsonb))->>'outside')::int from t),3,'closing warns about booked appointments');
select is((select api.calendar(biz,(today+1)::text)->'staff'->0->'hours'->(today+1)::text from t),'[]'::jsonb,'closure reaches every column');
select pg_temp.act(6);
select throws_ok($$select api.calendar(biz) from t$$,'PT404','NOT_FOUND','calendar is tenant scoped');
select throws_ok($$select api.calendar_cancel(biz,'4d000000-0000-4000-8000-000000000001') from t$$,'PT404','NOT_FOUND','cancel is tenant scoped');

-- Attendance ----------------------------------------------------------------
select pg_temp.act(3,'aal1');
select lives_ok($$select api.calendar_book(biz,'4d000000-0000-4000-8000-000000000005',beto,'2d000000-0000-4000-8000-000000000001',today::text,0,null,'Tarde',null,true) from t$$,'booking earlier today is allowed');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','attended',(select starts_at+interval '12 minutes 30 seconds' from public.appointments where id='4d000000-0000-4000-8000-000000000005')) from t$$,'attended with a time');
select is((select api.calendar(biz)->'appointments'->0->>'late_minutes' from t),'12','late minutes are computed');
select isnt((select api.calendar(biz)->'appointments'->0->>'marked_at' from t),null,'moment is stored');
select throws_ok($$select api.calendar_cancel(biz,'4d000000-0000-4000-8000-000000000005') from t$$,'PT409','ALREADY_MARKED','marked visits are not cancelled');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','absent') from t$$,'correct without a reason');
select is((select api.calendar(biz)->'appointments'->0->>'visit' from t),'absent','absent');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','pending') from t$$,'undo');
select is((select api.calendar(biz)->'appointments'->0->>'visit' from t),'pending','pending again');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','attended') from t$$,'attended now');
select isnt((select api.calendar(biz)->'appointments'->0->>'arrived_at' from t),null,'uses the current time');
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','attended',now()-interval '9 days') from t$$,'PT400','VALIDATION_ERROR','absurd time');

-- Finish: from arrival to the end of the service.
create function pg_temp.visit() returns jsonb language sql as $$
  select a from t,jsonb_array_elements(api.calendar(biz)->'appointments') a where a->>'id'='4d000000-0000-4000-8000-000000000005' $$;
select is(pg_temp.visit()->>'can_finish','true','an attended visit can be finished');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','pending') from t$$,'back to pending');
select is(pg_temp.visit()->>'can_finish','false','a pending one cannot');
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','finished') from t$$,'PT409','VISIT_NOT_OPEN','finish needs an arrival');
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','reopened') from t$$,'PT412','PRECONDITION_FAILED','nothing to reopen');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','attended') from t$$,'attended');
reset role;
update app.appointment_attendance set arrived_at=clock_timestamp()-interval '47 minutes 20 seconds' where appointment_id='4d000000-0000-4000-8000-000000000005';
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','finished',now()) from t$$,'PT400','VALIDATION_ERROR','finish takes no arrival');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','finished') from t$$,'finished');
select is(pg_temp.visit()->>'service_minutes','47','real duration is recorded');
select isnt(pg_temp.visit()->>'finished_at',null,'and the moment');
select is(pg_temp.visit()->>'visit','attended','still counts as attended');
select is(pg_temp.visit()->>'can_finish','false','only once');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','finished') from t$$,'double tap is harmless');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','attended') from t$$,'an outdated screen changes nothing');
select is(pg_temp.visit()->>'service_minutes','47','the finish survives');
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','pending') from t$$,'PT412','PRECONDITION_FAILED','an outdated undo is rejected');
select lives_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','reopened') from t$$,'undo the finish');
select is(pg_temp.visit()->>'finished_at',null,'finish removed');
select is((select extract(epoch from clock_timestamp()-arrived_at)>2800 from app.appointment_attendance where appointment_id='4d000000-0000-4000-8000-000000000005'),true,'arrival kept');
update app.appointment_attendance set arrived_at=clock_timestamp()-interval '13 hours' where appointment_id='4d000000-0000-4000-8000-000000000005';
select throws_ok($$select api.mark_visit(biz,'4d000000-0000-4000-8000-000000000005','finished') from t$$,'PT409','VISIT_NOT_OPEN','a forgotten visit is not finished days later');


-- Walk-ins: fresh barber, so the rest of today's agenda does not interfere.
select pg_temp.act(2,'aal1');
select lives_ok($$select api.calendar_walk_in(biz,'4d000000-0000-4000-8000-000000000006',caro,'2d000000-0000-4000-8000-000000000001') from t$$,'walk-in in one call');
select lives_ok($$select api.calendar_walk_in(biz,'4d000000-0000-4000-8000-000000000006',caro,'2d000000-0000-4000-8000-000000000001') from t$$,'double tap is harmless');
select is((select count(*) from jsonb_array_elements((select api.calendar(biz) from t)->'appointments') a where a->>'id'='4d000000-0000-4000-8000-000000000006' and a->>'visit'='attended'),1::bigint,'already marked as attended');
select throws_ok($$select api.calendar_walk_in(biz,gen_random_uuid(),caro,'2d000000-0000-4000-8000-000000000001') from t$$,'PT409','WALK_IN_BUSY','not over another appointment');
select is((select count(*) from public.customers where name_search='cliente sin turno'),1::bigint,'one shared record');
select pg_temp.act(3,'aal1');
select throws_ok($$select api.calendar_walk_in(biz,gen_random_uuid(),caro,'2d000000-0000-4000-8000-000000000001') from t$$,'PT404','NOT_FOUND','barbers only for themselves');
select pg_temp.act(6);
select throws_ok($$select api.calendar_walk_in(biz,gen_random_uuid(),caro,'2d000000-0000-4000-8000-000000000001') from t$$,'PT404','NOT_FOUND','tenant scoped');

-- Removing access -----------------------------------------------------------
select pg_temp.act(1);
select lives_ok($$select api.platform_set_access(pg_temp.u(3),(select biz from t),null)$$,'remove access');
select throws_ok($$select api.platform_save_user(pg_temp.u(1),'Dueño',false)$$,'PT403','FORBIDDEN','owner cannot lock themself out');
select lives_ok($$select api.platform_save_user(pg_temp.u(2),'Ana',false)$$,'block a user');
select pg_temp.act(3);
select throws_ok($$select api.calendar(biz) from t$$,'PT404','NOT_FOUND','access is gone at once');
select pg_temp.act(2);
select throws_ok($$select api.calendar(biz) from t$$,null,null,'blocked user has no access');
select ok(not has_table_privilege('authenticated','app.hours_requests','SELECT'),'requests are private');
select * from finish();
rollback;
