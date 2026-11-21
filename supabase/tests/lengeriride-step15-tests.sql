-- Jaapiva Step 15: automated tests for notifications and the ride lifecycle (start / finish).
-- Run in Supabase SQL Editor AFTER lengeriride-step15-lifecycle.sql.
-- It creates temporary fake users and rides, checks the rules, then ENDS WITH AN ERROR ON PURPOSE.
-- That error is the report, and it rolls back everything the test created.

do $$
declare
  vcar uuid; vbike uuid;   -- verified vehicles of the host (hosts must be verified to post rides)
  rep text := '';
  h  uuid := gen_random_uuid();  -- host
  p1 uuid := gen_random_uuid();  -- accepted rider
  p2 uuid := gen_random_uuid();  -- declined rider
  p3 uuid := gen_random_uuid();  -- rider still pending when the ride starts
  lengeri int; moran int;
  ride uuid; ride2 uuid; b1 uuid; b2 uuid; b3 uuid; b4 uuid;
  n int; n_all int; st text; v text; rec record; pass int; fail int;

  as_user text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', %L, ''role'', ''authenticated'')::text, true)';
begin
  select id into lengeri from public.places where name = 'Lengeri';
  select id into moran   from public.places where name = 'Moran';
  insert into auth.users (id, aud, role, email, phone) values
    (h,  'authenticated','authenticated','t-h-'  || h  || '@test.local','919900000011'),
    (p1, 'authenticated','authenticated','t-p1-' || p1 || '@test.local','919900000012'),
    (p2, 'authenticated','authenticated','t-p2-' || p2 || '@test.local','919900000013'),
    (p3, 'authenticated','authenticated','t-p3-' || p3 || '@test.local','919900000014');
  update public.profiles set display_name = 'Host Hari'   where id = h;
  update public.profiles set display_name = 'Rider Rima'  where id = p1;

  -- ===== requests notify the host (once) =====
  update public.profiles set identity_verified = true where id = h;
  insert into public.vehicles (owner_id, type, reg_number, model, colour, rc_path, status) values (h, 'car', 'AS23AB' || substr(h::text, 1, 4), 'Innova', 'White', h::text || '/rc.jpg', 'verified') returning id into vcar;
  insert into public.vehicles (owner_id, type, reg_number, model, colour, rc_path, status) values (h, 'bike', 'AS01XY' || substr(h::text, 1, 4), 'MT-15', 'Blue', h::text || '/rc.jpg', 'verified') returning id into vbike;
  execute format(as_user, h);
  ride := public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', vcar, 3, 30, null);
  execute format(as_user, p1); b1 := public.request_booking(ride, lengeri, moran, 1, 'hi');
  execute format(as_user, p2); b2 := public.request_booking(ride, lengeri, moran, 1, null);
  execute format(as_user, p3); b3 := public.request_booking(ride, lengeri, moran, 1, null);
  select count(*) into n from public.notifications where user_id = h and type = 'request_received' and ride_id = ride;
  rep := rep || case when n = 3 then 'PASS ' else 'FAIL ' end || 'host gets one notification per ride request' || E'\n';
  select data->>'actor_name' into v from public.notifications where user_id = h and booking_id = b1;
  rep := rep || case when v = 'Rider Rima' then 'PASS ' else 'FAIL ' end || 'the request notification carries the rider''s name' || E'\n';
  perform public._notify(h, 'request_received', b1, p1);
  select count(*) into n from public.notifications where user_id = h and type = 'request_received' and booking_id = b1;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'the same event never creates a duplicate notification' || E'\n';

  -- ===== accept / reject notify the rider =====
  execute format(as_user, h);
  perform public.accept_booking(b1);
  perform public.reject_booking(b2);
  select count(*) into n from public.notifications where user_id = p1 and type = 'request_accepted' and booking_id = b1;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'rider is notified when the host accepts' || E'\n';
  select data->>'actor_name' into v from public.notifications where user_id = p1 and type = 'request_accepted';
  rep := rep || case when v = 'Host Hari' then 'PASS ' else 'FAIL ' end || 'the acceptance notification carries the host''s name' || E'\n';
  select count(*) into n from public.notifications where user_id = p2 and type = 'request_rejected' and booking_id = b2;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'rider is notified when the host rejects' || E'\n';

  -- ===== privacy of notifications =====
  select count(*) into n_all from public.notifications;
  execute 'set local role authenticated';
  execute format(as_user, p1);
  select count(*) into n from public.notifications;
  rep := rep || case when n >= 1 and n < n_all then 'PASS ' else 'FAIL ' end || 'a user can read only their own notifications' || E'\n';
  begin
    insert into public.notifications (user_id, type, booking_id) values (p1, 'ride_started', b1);
    rep := rep || 'FAIL a user could write a notification' || E'\n';
  exception when insufficient_privilege then
    rep := rep || 'PASS users cannot create or edit notifications directly' || E'\n';
  end;
  execute 'reset role';
  select count(*) into n from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications';
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'notifications are published for live updates' || E'\n';

  -- ===== not started yet: nothing is "ongoing" =====
  execute format(as_user, p1);
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'an accepted ride that has not started is not ongoing (rider)' || E'\n';
  execute format(as_user, h);
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a posted ride that has not started is not ongoing (host)' || E'\n';

  -- ===== starting a ride =====
  execute format(as_user, p1);
  begin perform public.start_ride(ride); rep := rep || 'FAIL a rider started the ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Ride not found%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only the host can start a ride' || E'\n'; end;
  execute format(as_user, h);
  ride2 := public.create_ride(lengeri, moran, '{}', now() + interval '6 hours', vbike, 1, 20, null);
  begin perform public.start_ride(ride2); rep := rep || 'FAIL started too early with no riders' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%up to 3 hours%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a ride cannot be started more than 3 hours early' || E'\n'; end;
  perform public.cancel_ride(ride2);
  ride2 := public.create_ride(lengeri, moran, '{}', now() + interval '1 hour', vbike, 1, 20, null);
  begin perform public.start_ride(ride2); rep := rep || 'FAIL started with no accepted rider' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%at least one rider%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a ride cannot start without an accepted rider' || E'\n'; end;
  perform public.cancel_ride(ride2);

  perform public.start_ride(ride);
  select status into st from public.rides where id = ride;
  rep := rep || case when st = 'started' then 'PASS ' else 'FAIL ' end || 'the host can start a ride that has an accepted rider' || E'\n';
  select count(*) into n from public.notifications where user_id = p1 and type = 'ride_started' and booking_id = b1;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'the accepted rider is told the ride has started' || E'\n';
  select status into st from public.bookings where id = b3;
  rep := rep || case when st = 'rejected' then 'PASS ' else 'FAIL ' end || 'requests still pending are closed when the ride starts' || E'\n';
  select count(*) into n from public.notifications where user_id = p3 and type = 'request_rejected';
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'and those riders are told' || E'\n';

  -- ===== ongoing ride detection =====
  select * into rec from public.my_active_ride();
  rep := rep || case when rec.ride_id = ride and rec.role = 'host' and rec.origin_name = 'Lengeri' and rec.dest_name = 'Moran' then 'PASS ' else 'FAIL ' end || 'host sees the ride as ongoing, with the real start and drop' || E'\n';
  execute format(as_user, p1);
  select * into rec from public.my_active_ride();
  rep := rep || case when rec.ride_id = ride and rec.role = 'passenger' and rec.pickup_name = 'Lengeri' and rec.drop_name = 'Moran' and rec.other_name = 'Host Hari' then 'PASS ' else 'FAIL ' end || 'accepted rider sees the same ride as ongoing, with host details' || E'\n';
  execute format(as_user, p2);
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a declined rider sees no ongoing ride' || E'\n';
  execute format(as_user, p3);
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a rider whose request was closed sees no ongoing ride' || E'\n';
  select count(*) into n from public.search_rides(lengeri, moran, ((now() + interval '2 hours') at time zone 'Asia/Kolkata')::date, 1) where ride_id = ride;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a started ride no longer appears in search' || E'\n';

  -- ===== things that must be blocked while a ride is ongoing =====
  execute format(as_user, h);
  begin perform public.cancel_ride(ride); rep := rep || 'FAIL cancelled a started ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Finish it instead%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a started ride cannot be cancelled' || E'\n'; end;
  execute format(as_user, p1);
  begin perform public.cancel_booking(b1); rep := rep || 'FAIL rider left a started ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%already started%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a rider cannot cancel once the ride has started' || E'\n'; end;
  begin perform public.finish_ride(ride); rep := rep || 'FAIL a rider finished the ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Ride not found%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only the host can finish a ride' || E'\n'; end;

  -- ===== finishing =====
  execute format(as_user, h);
  perform public.finish_ride(ride);
  select status into st from public.rides where id = ride;
  rep := rep || case when st = 'completed' then 'PASS ' else 'FAIL ' end || 'the host can finish the ride' || E'\n';
  perform public.finish_ride(ride);
  rep := rep || 'PASS finishing twice is harmless' || E'\n';
  select count(*) into n from public.notifications where user_id = p1 and type = 'ride_completed' and booking_id = b1;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'the rider is told the journey is complete' || E'\n';
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a completed ride is no longer ongoing (host)' || E'\n';
  execute format(as_user, p1);
  select count(*) into n from public.my_active_ride();
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'a completed ride is no longer ongoing (rider)' || E'\n';
  select status into st from public.bookings where id = b1;
  rep := rep || case when st = 'accepted' then 'PASS ' else 'FAIL ' end || 'the rider''s trip stays on record as accepted, so it shows in My trips' || E'\n';
  execute format(as_user, h);
  begin perform public.start_ride(ride); rep := rep || 'FAIL restarted a completed ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%cannot be started%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a completed ride cannot be started again' || E'\n'; end;

  -- ===== cancelling a ride notifies riders =====
  ride2 := public.create_ride(lengeri, moran, '{}', now() + interval '5 hours', vcar, 2, 25, null);
  execute format(as_user, p2); b4 := public.request_booking(ride2, lengeri, moran, 1, null);
  execute format(as_user, h);  perform public.accept_booking(b4); perform public.cancel_ride(ride2);
  select count(*) into n from public.notifications where user_id = p2 and type = 'ride_cancelled' and booking_id = b4;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'riders are told when the host cancels' || E'\n';

  -- ===== reading notifications =====
  execute format(as_user, p1);
  perform public.mark_notifications_read();
  select count(*) into n from public.notifications where user_id = p1 and read_at is null;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'marking as read clears the unread count' || E'\n';
  select count(*) into n from public.notifications where user_id = h and read_at is not null;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'and it never touches someone else''s notifications' || E'\n';

  pass := (length(rep) - length(replace(rep, 'PASS', ''))) / 4;
  fail := (length(rep) - length(replace(rep, 'FAIL', ''))) / 4;
  raise exception E'\n===== Jaapiva STEP 15 TEST REPORT (test data rolled back) =====\n% passed, % failed\n\n%', pass, fail, rep;
end $$;
