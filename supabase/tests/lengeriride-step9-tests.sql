-- Jaapiva Step 9: automated database tests.
-- Run in Supabase SQL Editor. It creates 3 temporary fake users and test rides,
-- checks the rules, then ENDS WITH AN ERROR ON PURPOSE. That error is the report,
-- and it rolls back everything the test created. Nothing real is changed.

do $$
declare
  vcar uuid; vbike uuid;   -- verified vehicles of the host (hosts must be verified to post rides)
  rep text := '';
  d  uuid := gen_random_uuid();   -- driver
  p1 uuid := gen_random_uuid();   -- passenger 1
  p2 uuid := gen_random_uuid();   -- passenger 2
  lengeri int; moran int; dibru int;
  ride uuid; ride2 uuid; b1 uuid; b2 uuid; b3 uuid;
  n int; ph text; s int; st text;
  tmrw timestamptz := now() + interval '1 day';
  tdate date := ((now() + interval '1 day') at time zone 'Asia/Kolkata')::date;
  pass int; fail int;
begin
  select id into lengeri from public.places where name = 'Lengeri';
  select id into moran   from public.places where name = 'Moran';
  select id into dibru   from public.places where name = 'Dibrugarh';

  -- three throwaway users (the signup trigger creates their profile and private phone)
  insert into auth.users (id, aud, role, email, phone) values
    (d,  'authenticated','authenticated','t-d-'  || d  || '@test.local','919900000001'),
    (p1, 'authenticated','authenticated','t-p1-' || p1 || '@test.local','919900000002'),
    (p2, 'authenticated','authenticated','t-p2-' || p2 || '@test.local','919900000003');

  -- A. Security settings
  select count(*) into n from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
   where ns.nspname = 'public' and c.relrowsecurity
     and c.relname in ('places','profiles','user_private','rides','ride_stops','bookings','reports');
  rep := rep || case when n = 7 then 'PASS ' else 'FAIL ' end || 'row security is on for all 7 tables' || E'\n';
  rep := rep || case when not has_table_privilege('authenticated','public.user_private','select') then 'PASS ' else 'FAIL ' end || 'signed-in users cannot read phone numbers directly' || E'\n';
  rep := rep || case when not has_table_privilege('anon','public.rides','select') then 'PASS ' else 'FAIL ' end || 'logged-out visitors cannot read rides' || E'\n';
  rep := rep || case when not has_function_privilege('anon','public.get_contact(uuid)','execute') then 'PASS ' else 'FAIL ' end || 'logged-out visitors cannot call get_contact' || E'\n';
  rep := rep || case when has_function_privilege('authenticated','public.accept_booking(uuid)','execute') then 'PASS ' else 'FAIL ' end || 'signed-in users can call accept_booking' || E'\n';
  rep := rep || case when not has_table_privilege('authenticated','public.bookings','update') then 'PASS ' else 'FAIL ' end || 'users cannot edit bookings directly' || E'\n';

  -- B. Posting and searching
  update public.profiles set identity_verified = true where id = d;
  insert into public.vehicles (owner_id, type, reg_number, model, colour, rc_path, status) values (d, 'car', 'AS23AB' || substr(d::text, 1, 4), 'Innova', 'White', d::text || '/rc.jpg', 'verified') returning id into vcar;
  insert into public.vehicles (owner_id, type, reg_number, model, colour, rc_path, status) values (d, 'bike', 'AS01XY' || substr(d::text, 1, 4), 'MT-15', 'Blue', d::text || '/rc.jpg', 'verified') returning id into vbike;
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  ride := public.create_ride(lengeri, moran, '{}', tmrw, vbike, 1, 30, 'test');
  ride2 := public.create_ride(lengeri, dibru, array[moran], tmrw + interval '1 hour', vcar, 3, 50, 'test');
  rep := rep || case when ride is not null and ride2 is not null then 'PASS ' else 'FAIL ' end || 'drivers can post rides (direct and with a stop on the way)' || E'\n';

  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  select count(*) into n from public.search_rides(lengeri, moran, tdate, 1) where ride_id = ride;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'search finds a ride in the right direction' || E'\n';
  select count(*) into n from public.search_rides(moran, lengeri, tdate, 1) where ride_id = ride;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'search does NOT find it in the opposite direction' || E'\n';
  select count(*) into n from public.search_rides(moran, dibru, tdate, 1) where ride_id = ride2;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'search finds a ride from a stop on the way to the end' || E'\n';
  select count(*) into n from public.search_rides(dibru, moran, tdate, 1) where ride_id = ride2;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'search does NOT match a stop backwards along the route' || E'\n';
  select count(*) into n from public.search_rides(lengeri, moran, tdate, 2) where ride_id = ride;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a 1-seat bike is hidden when 2 seats are needed' || E'\n';

  -- C. Requests
  b1 := public.request_booking(ride, lengeri, moran, 1, null);
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role','authenticated')::text, true);
  b2 := public.request_booking(ride, lengeri, moran, 1, 'second rider');
  rep := rep || case when b1 is not null and b2 is not null then 'PASS ' else 'FAIL ' end || 'two riders can both request the last seat (pending)' || E'\n';

  begin
    perform public.request_booking(ride, lengeri, moran, 1, null);
    rep := rep || 'FAIL duplicate request allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%already have a request%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'same rider cannot request the same ride twice' || E'\n';
  end;

  begin
    perform public.request_booking(ride2, moran, lengeri, 1, null);
    rep := rep || 'FAIL backwards pickup/drop-off allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%do not fit%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'pickup/drop-off must follow the ride route order' || E'\n';
  end;

  begin
    perform public.accept_booking(b2);
    rep := rep || 'FAIL rider accepted own request' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Only the driver%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a rider cannot accept their own request' || E'\n';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  begin
    perform public.request_booking(ride, lengeri, moran, 1, null);
    rep := rep || 'FAIL driver booked own ride' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%own ride%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a driver cannot book their own ride' || E'\n';
  end;

  -- D. Privacy before acceptance
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  begin
    perform * from public.get_contact(b1);
    rep := rep || 'FAIL phone visible before acceptance' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%only after the driver accepts%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'phone number is hidden while the request is pending' || E'\n';
  end;

  -- E. Accepting: last seat goes to only one rider
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  perform public.accept_booking(b1);
  select seats_available, status into s, st from public.rides where id = ride;
  rep := rep || case when s = 0 and st = 'full' then 'PASS ' else 'FAIL ' end || 'accepting the last seat makes the ride full' || E'\n';
  begin
    perform public.accept_booking(b2);
    rep := rep || 'FAIL last seat given to two riders' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%no longer open%' or sqlerrm like '%seats%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'second rider cannot take the same last seat' || E'\n';
  end;

  -- F. Contact after acceptance
  select contact_phone into ph from public.get_contact(b1);
  rep := rep || case when ph = '919900000002' then 'PASS ' else 'FAIL ' end || 'driver sees the accepted rider''s phone' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  select contact_phone into ph from public.get_contact(b1);
  rep := rep || case when ph = '919900000001' then 'PASS ' else 'FAIL ' end || 'accepted rider sees the driver''s phone' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role','authenticated')::text, true);
  begin
    perform * from public.get_contact(b1);
    rep := rep || 'FAIL stranger can see phone' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Not available%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a third person cannot see anyone''s phone' || E'\n';
  end;

  -- G. Cancelling returns the seat; then the waiting rider can take it
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  perform public.cancel_booking(b1);
  select seats_available, status into s, st from public.rides where id = ride;
  rep := rep || case when s = 1 and st = 'open' then 'PASS ' else 'FAIL ' end || 'cancelling an accepted booking gives the seat back and reopens the ride' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  perform public.accept_booking(b2);
  select seats_available into s from public.rides where id = ride;
  rep := rep || case when s = 0 then 'PASS ' else 'FAIL ' end || 'the waiting rider can now be accepted' || E'\n';

  -- H. Reports
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role','authenticated')::text, true);
  perform public.create_report(d, b2, 'no_show', 'test');
  rep := rep || 'PASS a rider can report their driver' || E'\n';
  begin
    perform public.create_report(d, b2, 'no_show', 'again');
    rep := rep || 'FAIL duplicate report allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%already reported%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'the same booking cannot be reported twice' || E'\n';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  begin
    perform public.create_report(d, b2, 'other', 'not my booking');
    rep := rep || 'FAIL stranger report allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%only report someone%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'you cannot report someone you have no booking with' || E'\n';
  end;

  -- I. Bad input and permissions
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  begin
    perform public.create_ride(lengeri, moran, '{}', now() - interval '1 hour', vbike, 1, 0, null);
    rep := rep || 'FAIL past ride allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Departure time%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'rides in the past are refused' || E'\n';
  end;
  begin
    perform public.create_ride(moran, moran, '{}', tmrw, vbike, 1, 0, null);
    rep := rep || 'FAIL same start and end allowed' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%must be different%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'start and end must differ' || E'\n';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role','authenticated')::text, true);
  begin
    perform public.cancel_ride(ride);
    rep := rep || 'FAIL stranger cancelled a ride' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Ride not found%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only the driver can cancel their ride' || E'\n';
  end;

  -- J. Suspension
  perform public.admin_suspend_user(p1);
  begin
    perform public.request_booking(ride2, lengeri, moran, 1, null);
    rep := rep || 'FAIL suspended user could request' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%suspended%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'suspended users cannot request seats' || E'\n';
  end;

  pass := (length(rep) - length(replace(rep, 'PASS', ''))) / 4;
  fail := (length(rep) - length(replace(rep, 'FAIL', ''))) / 4;
  raise exception E'\n===== Jaapiva TEST REPORT (test data rolled back) =====\n% passed, % failed\n\n%', pass, fail, rep;
end $$;
