-- Jaapiva V2: automated tests for verification, vehicles, reviews, trusted contacts and trip sharing.
-- Run in Supabase SQL Editor AFTER lengeriride-step16-trust.sql.
-- It creates temporary fake users and rides, checks the rules, then ENDS WITH AN ERROR ON PURPOSE.
-- That error is the report, and it rolls back everything the test created.

do $$
declare
  rep text := '';
  h  uuid := gen_random_uuid();  -- host
  h2 uuid := gen_random_uuid();  -- a second host
  r1 uuid := gen_random_uuid();  -- rider (accepted)
  r2 uuid := gen_random_uuid();  -- rider (accepted)
  o  uuid := gen_random_uuid();  -- outsider
  a  uuid := gen_random_uuid();  -- admin
  lengeri int; moran int;
  v1 uuid; v2 uuid; v3 uuid; vh2 uuid; ride uuid; ride2 uuid; bk1 uuid; bk2 uuid; bk3 uuid; tok text; tok2 text; sid uuid;
  n int; n2 int; st text; txt text; j jsonb; avg numeric; cnt int; pass int; fail int;
  as_user text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', %L, ''role'', ''authenticated'')::text, true)';
begin
  select id into lengeri from public.places where name = 'Lengeri';
  select id into moran   from public.places where name = 'Moran';
  insert into auth.users (id, aud, role, email, phone, phone_confirmed_at) values
    (h,  'authenticated','authenticated','t-h-'  || h  || '@test.local','919900000021', now()),
    (h2, 'authenticated','authenticated','t-h2-' || h2 || '@test.local','919900000022', now()),
    (r1, 'authenticated','authenticated','t-r1-' || r1 || '@test.local','919900000023', now()),
    (r2, 'authenticated','authenticated','t-r2-' || r2 || '@test.local','919900000024', now()),
    (o,  'authenticated','authenticated','t-o-'  || o  || '@test.local','919900000025', null),
    (a,  'authenticated','authenticated','t-a-'  || a  || '@test.local','919900000026', now());
  insert into public.admins (user_id) values (a);
  update public.profiles set display_name = 'Host Hari' where id = h;
  update public.profiles set display_name = 'Rider Rima' where id = r1;

  -- ===== 1. phone verification status =====
  execute format(as_user, h);
  rep := rep || case when public.my_phone_verified() then 'PASS ' else 'FAIL ' end || 'a person who logged in with an OTP is shown as phone-verified' || E'\n';
  execute format(as_user, o);
  rep := rep || case when not public.my_phone_verified() then 'PASS ' else 'FAIL ' end || 'an unconfirmed number is not shown as verified' || E'\n';

  -- ===== 2. a host who is not verified cannot post =====
  execute format(as_user, h);
  begin
    perform public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', gen_random_uuid(), 1, 20, null);
    rep := rep || 'FAIL unverified host posted a ride' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Verify your identity%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a host without identity verification cannot post a ride' || E'\n';
  end;

  -- ===== 3. identity application =====
  select count(*) into n from public.identity_verifications where user_id = h;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'before applying, the status is Not Submitted (no application)' || E'\n';
  begin
    perform public.submit_identity('Host Hari', 'aadhaar', r1::text || '/id.jpg', h::text || '/selfie.jpg');
    rep := rep || 'FAIL used someone else''s folder' || E'\n';
  exception when others then
    rep := rep || case when sqlerrm like '%Invalid document%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'documents must be in your own folder' || E'\n';
  end;
  begin
    perform public.submit_identity('Host Hari', 'driving_licence', h::text || '/id.jpg', h::text || '/selfie.jpg');
    rep := rep || 'FAIL driving licence accepted as ID' || E'\n';
  exception when check_violation then
    rep := rep || 'PASS driving licence is not an accepted ID type' || E'\n';
  end;
  perform public.submit_identity('Host Hari', 'aadhaar', h::text || '/id.jpg', h::text || '/selfie.jpg');
  select status into st from public.identity_verifications where user_id = h;
  rep := rep || case when st = 'pending' then 'PASS ' else 'FAIL ' end || 'a new application starts as Pending' || E'\n';
  begin perform public.submit_identity('Host Hari', 'aadhaar', h::text || '/id2.jpg', h::text || '/selfie2.jpg');
    rep := rep || 'FAIL applied twice' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%already pending%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a pending application cannot be submitted again' || E'\n'; end;

  -- ===== 4. people cannot approve themselves, or read each other's documents =====
  execute 'set local role authenticated';
  execute format(as_user, h);
  begin update public.identity_verifications set status = 'verified' where user_id = h;
    rep := rep || 'FAIL user edited own verification' || E'\n';
  exception when insufficient_privilege then rep := rep || 'PASS users cannot change their own verification status' || E'\n'; end;
  begin update public.profiles set identity_verified = true where id = h;
    rep := rep || 'FAIL user set own badge' || E'\n';
  exception when insufficient_privilege then rep := rep || 'PASS users cannot give themselves the verified badge' || E'\n'; end;
  execute format(as_user, r1);
  select count(*) into n from public.identity_verifications;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'another person cannot see someone else''s identity application' || E'\n';
  execute 'reset role';
  execute format(as_user, o);
  begin perform public.admin_review_identity(h, 'verified', null); rep := rep || 'FAIL non-admin approved' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Not allowed%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only an admin can review applications' || E'\n'; end;
  begin perform * from public.admin_list_identity('open'); rep := rep || 'FAIL non-admin listed applications' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Not allowed%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only an admin can list applications' || E'\n'; end;

  -- ===== 5. admin review: under review, resubmission, rejection need reasons =====
  execute format(as_user, a);
  perform public.admin_review_identity(h, 'under_review', null);
  select status into st from public.identity_verifications where user_id = h;
  rep := rep || case when st = 'under_review' then 'PASS ' else 'FAIL ' end || 'admin can mark an application Under Review' || E'\n';
  begin perform public.admin_review_identity(h, 'rejected', ' ');
    rep := rep || 'FAIL rejected without a reason' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%reason%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'rejecting needs a reason' || E'\n'; end;
  perform public.admin_review_identity(h, 'resubmission_required', 'Selfie is blurry');
  select status || '|' || reason into txt from public.identity_verifications where user_id = h;
  rep := rep || case when txt = 'resubmission_required|Selfie is blurry' then 'PASS ' else 'FAIL ' end || 'admin can ask for a resubmission with a reason' || E'\n';
  execute format(as_user, h);
  perform public.submit_identity('Host Hari', 'aadhaar', h::text || '/id2.jpg', h::text || '/selfie2.jpg');
  select status || '|' || coalesce(reason, 'none') into txt from public.identity_verifications where user_id = h;
  rep := rep || case when txt = 'pending|none' then 'PASS ' else 'FAIL ' end || 'after resubmitting, it is Pending again and the old reason is cleared' || E'\n';
  execute format(as_user, a);
  perform public.admin_review_identity(h, 'verified', null);
  select identity_verified into st from public.profiles where id = h;
  rep := rep || case when st = 'true' or st = 't' then 'PASS ' else 'FAIL ' end || 'approval gives the public verified badge' || E'\n';
  begin execute format(as_user, h); perform public.submit_identity('Host Hari', 'aadhaar', h::text || '/x.jpg', h::text || '/y.jpg');
    rep := rep || 'FAIL a verified person re-applied' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%already verified%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a verified identity cannot be overwritten by the user' || E'\n'; end;

  -- ===== 6. vehicles =====
  execute format(as_user, h);
  v1 := public.submit_vehicle(null, 'car', 'AS 23 AB 1234', 'Innova Crysta', 'White', h::text || '/rc1.jpg');
  begin perform public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', v1, 3, 20, null);
    rep := rep || 'FAIL posted with an unverified vehicle' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%verified vehicles%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a verified host still cannot post with a vehicle that is not approved' || E'\n'; end;
  execute format(as_user, h2);
  begin perform public.submit_vehicle(null, 'car', 'as23ab1234', 'Another', 'Red', h2::text || '/rc.jpg');
    rep := rep || 'FAIL duplicate registration' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%already registered%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'the same registration number cannot be added twice, however it is typed' || E'\n'; end;
  execute format(as_user, a);
  perform public.admin_review_vehicle(v1, 'verified', null);
  execute format(as_user, h);
  v2 := public.submit_vehicle(null, 'scooty', 'AS01CD5678', 'Pleasure', 'Pink', h::text || '/rc2.jpg');
  select count(*) into n from public.vehicles where owner_id = h;
  rep := rep || case when n = 2 then 'PASS ' else 'FAIL ' end || 'a host can keep several vehicles' || E'\n';
  execute format(as_user, a); perform public.admin_review_vehicle(v2, 'verified', null);
  execute format(as_user, h);
  ride := public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', v1, 3, 20, null);
  select vehicle_type || '|' || vehicle_verified into txt from public.rides where id = ride;
  rep := rep || case when txt = 'car|true' then 'PASS ' else 'FAIL ' end || 'a verified host with a verified vehicle can post, and the ride carries its vehicle' || E'\n';
  begin perform public.create_ride(lengeri, moran, '{}', now() + interval '3 hours', v2, 2, 20, null);
    rep := rep || 'FAIL two seats on a scooty' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%two-wheeler%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a scooty cannot offer more than one seat' || E'\n'; end;
  begin
    for n in 1..4 loop perform public.submit_vehicle(null, 'bike', 'AS09ZZ000' || n, 'Bike' || n, 'Black', h::text || '/rc.jpg'); end loop;
    rep := rep || 'FAIL more than 5 vehicles' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%up to 5%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a person can have at most 5 vehicles' || E'\n'; end;
  -- another host cannot use my vehicle
  execute format(as_user, a);
  perform public.submit_identity('x', 'pan', a::text || '/i.jpg', a::text || '/s.jpg');
  execute format(as_user, h2);
  perform public.submit_identity('Host Two', 'pan', h2::text || '/i.jpg', h2::text || '/s.jpg');
  execute format(as_user, a); perform public.admin_review_identity(h2, 'verified', null);
  execute format(as_user, h2);
  vh2 := public.submit_vehicle(null, 'bike', 'AS11EF9999', 'Splendor', 'Black', h2::text || '/rc.jpg');
  begin perform public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', v1, 1, 20, null);
    rep := rep || 'FAIL used another host''s vehicle' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%verified vehicles%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a host cannot post with someone else''s vehicle' || E'\n'; end;
  -- a verified vehicle cannot be edited, a rejected one can
  execute format(as_user, h);
  begin perform public.submit_vehicle(v1, 'car', 'AS23AB1234', 'Innova', 'Silver', h::text || '/rc9.jpg');
    rep := rep || 'FAIL edited a verified vehicle' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%cannot be edited%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a verified vehicle cannot be edited by its owner' || E'\n'; end;
  execute format(as_user, a); perform public.admin_review_vehicle(vh2, 'resubmission_required', 'RC photo is cut off');
  execute format(as_user, h2);
  perform public.submit_vehicle(vh2, 'bike', 'AS11EF9999', 'Splendor', 'Black', h2::text || '/rc-new.jpg');
  select status into st from public.vehicles where id = vh2;
  rep := rep || case when st = 'pending' then 'PASS ' else 'FAIL ' end || 'a vehicle sent back for resubmission becomes Pending when resubmitted' || E'\n';

  -- ===== 7. who can see the vehicle plate =====
  execute format(as_user, r1); bk1 := public.request_booking(ride, lengeri, moran, 1, null);
  execute format(as_user, r2); bk2 := public.request_booking(ride, lengeri, moran, 1, null);
  execute format(as_user, o);
  select reg_number into txt from public.ride_vehicle(ride);
  rep := rep || case when txt is null then 'PASS ' else 'FAIL ' end || 'a stranger sees the vehicle but not the registration number' || E'\n';
  execute format(as_user, r1);
  select reg_number into txt from public.ride_vehicle(ride);
  rep := rep || case when txt is null then 'PASS ' else 'FAIL ' end || 'a rider whose request is still pending does not see the plate' || E'\n';
  execute format(as_user, h);
  perform public.accept_booking(bk1); perform public.accept_booking(bk2);
  select reg_number into txt from public.ride_vehicle(ride);
  rep := rep || case when txt = 'AS 23 AB 1234' then 'PASS ' else 'FAIL ' end || 'the host sees the plate' || E'\n';
  execute format(as_user, r1);
  select reg_number into txt from public.ride_vehicle(ride);
  rep := rep || case when txt = 'AS 23 AB 1234' then 'PASS ' else 'FAIL ' end || 'an accepted rider sees the plate' || E'\n';

  -- ===== 8. reviews: not before completion =====
  begin perform public.submit_review(ride, h, 5, 'great');
    rep := rep || 'FAIL reviewed before the ride finished' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%once it is completed%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a ride cannot be reviewed before it is completed' || E'\n'; end;

  -- ===== 9. trusted contacts and trip sharing (before the ride starts) =====
  execute 'set local role authenticated';
  execute format(as_user, r1);
  insert into public.trusted_contacts (name, phone) values ('Maa', '919900011111');
  select count(*) into n from public.trusted_contacts;
  execute format(as_user, o);
  select count(*) into n2 from public.trusted_contacts;
  rep := rep || case when n = 1 and n2 = 0 then 'PASS ' else 'FAIL ' end || 'trusted contacts are private to their owner' || E'\n';
  execute format(as_user, r1);
  begin
    for n in 1..5 loop insert into public.trusted_contacts (name, phone) values ('Extra ' || n, '91990002000' || n); end loop;
    rep := rep || 'FAIL more than 5 contacts' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%up to 5%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'at most 5 trusted contacts' || E'\n'; end;
  execute 'reset role';
  execute format(as_user, o);
  begin perform public.create_trip_share(ride, null, 12); rep := rep || 'FAIL outsider shared a trip' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%host and confirmed riders%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only the host and confirmed riders can share a trip' || E'\n'; end;
  execute format(as_user, h);
  tok := public.create_trip_share(ride, null, 12);
  execute format(as_user, r1);
  tok2 := public.create_trip_share(ride, (select id from public.trusted_contacts where user_id = r1 limit 1), 6);
  rep := rep || case when char_length(tok) = 64 and tok <> tok2 then 'PASS ' else 'FAIL ' end || 'the host and a confirmed rider can each create a long, random link' || E'\n';
  begin perform public.create_trip_share(ride, null, 100); rep := rep || 'FAIL 100 hours' || E'\n';
  exception when others then rep := rep || 'PASS links are limited to 48 hours' || E'\n'; end;
  execute format(as_user, h2);
  begin perform public.create_trip_share(ride, null, 12); rep := rep || 'FAIL unrelated host shared' || E'\n';
  exception when others then rep := rep || 'PASS another host cannot share a trip they are not on' || E'\n'; end;

  -- the public page (no login)
  execute 'set local role anon';
  j := public.get_shared_trip(tok);
  rep := rep || case when (j->>'active')::boolean and j->>'host' = 'Host Hari' and j->>'from' = 'Lengeri' and j->>'to' = 'Moran'
                      and j->'vehicle'->>'model' = 'Innova Crysta' and j->'vehicle'->>'reg' = 'AS 23 AB 1234' then 'PASS ' else 'FAIL ' end
         || 'anyone with the link sees the trip, the host and the vehicle (no login needed)' || E'\n';
  rep := rep || case when j::text !~ '9199000' and j::text !~ 'user_id' then 'PASS ' else 'FAIL ' end || 'the shared page contains no phone numbers or account ids' || E'\n';
  rep := rep || case when not (public.get_shared_trip('0123456789abcdef0123456789abcdef')->>'active')::boolean then 'PASS ' else 'FAIL ' end || 'a wrong link shows nothing' || E'\n';
  begin perform public.create_trip_share(ride, null, 12); rep := rep || 'FAIL anon created a share' || E'\n';
  exception when insufficient_privilege then rep := rep || 'PASS logged-out visitors cannot create or list shares' || E'\n'; end;
  execute 'reset role';
  execute format(as_user, r1);
  select id into sid from public.trip_shares where token = tok2;
  j := public.get_shared_trip(tok2);
  rep := rep || case when j->>'role' = 'rider' and j->>'sharer' = 'Rider Rima' then 'PASS ' else 'FAIL ' end || 'a rider''s link shows the rider''s own trip' || E'\n';
  execute format(as_user, o);
  begin perform public.revoke_trip_share(sid); rep := rep || 'FAIL someone else stopped my link' || E'\n';
  exception when others then rep := rep || 'PASS only the owner can stop a link' || E'\n'; end;
  execute format(as_user, r1);
  perform public.revoke_trip_share(sid);
  rep := rep || case when not (public.get_shared_trip(tok2)->>'active')::boolean then 'PASS ' else 'FAIL ' end || 'a stopped link no longer works' || E'\n';
  update public.trip_shares set expires_at = now() - interval '1 minute' where token = tok;
  rep := rep || case when not (public.get_shared_trip(tok)->>'active')::boolean then 'PASS ' else 'FAIL ' end || 'an expired link no longer works' || E'\n';
  execute 'set local role authenticated';
  execute format(as_user, o);
  select count(*) into n from public.trip_shares;
  rep := rep || case when n = 0 then 'PASS ' else 'FAIL ' end || 'nobody can read other people''s share links' || E'\n';
  execute 'reset role';

  -- ===== 10. run the ride, then review it =====
  execute format(as_user, h);
  perform public.start_ride(ride);
  perform public.finish_ride(ride);
  begin perform public.create_trip_share(ride, null, 12); rep := rep || 'FAIL shared a finished trip' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%before it starts or while%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a finished trip cannot be shared' || E'\n'; end;
  -- a real journey takes longer than the few milliseconds this test needs
  update public.rides set started_at = now() - interval '40 minutes', completed_at = now() - interval '10 minutes' where id = ride;

  execute format(as_user, r1);
  perform public.submit_review(ride, h, 5, 'Safe and on time');
  begin perform public.submit_review(ride, h, 4, 'again'); rep := rep || 'FAIL reviewed twice' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%already reviewed%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'one review per person per ride' || E'\n'; end;
  begin perform public.submit_review(ride, h, 0, null); rep := rep || 'FAIL 0 stars' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%1 to 5%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'ratings must be 1 to 5 stars' || E'\n'; end;
  begin perform public.submit_review(ride, r2, 5, null); rep := rep || 'FAIL rider reviewed rider' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%host and riders%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'two riders cannot review each other' || E'\n'; end;
  begin perform public.submit_review(ride, r1, 5, null); rep := rep || 'FAIL self review' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%yourself%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'you cannot review yourself' || E'\n'; end;
  execute format(as_user, o);
  begin perform public.submit_review(ride, h, 1, 'fake'); rep := rep || 'FAIL outsider reviewed' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%host and riders%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'someone who was not on the ride cannot review it' || E'\n'; end;
  execute format(as_user, h);
  perform public.submit_review(ride, r1, 4, 'Punctual');
  begin perform public.submit_review(ride, o, 5, null); rep := rep || 'FAIL host reviewed a stranger' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%host and riders%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a host can only review riders of that ride' || E'\n'; end;
  rep := rep || 'PASS the host can review a rider, and a rider can review the host' || E'\n';
  execute 'set local role authenticated';
  execute format(as_user, r2);
  begin insert into public.reviews (ride_id, reviewer_id, reviewee_id, rating) values (ride, r2, h, 5); rep := rep || 'FAIL direct insert' || E'\n';
  exception when insufficient_privilege then rep := rep || 'PASS reviews can only be created through the checked function' || E'\n'; end;
  execute 'reset role';

  -- ratings on profiles
  select rating_avg, rating_count into avg, cnt from public.profiles where id = h;
  rep := rep || case when avg = 5.00 and cnt = 1 then 'PASS ' else 'FAIL ' end || 'the profile shows the average rating and review count' || E'\n';
  execute format(as_user, r2); perform public.submit_review(ride, h, 3, 'Late start');
  select rating_avg, rating_count into avg, cnt from public.profiles where id = h;
  rep := rep || case when avg = 4.00 and cnt = 2 then 'PASS ' else 'FAIL ' end || 'a second review updates the average (5 and 3 make 4.0)' || E'\n';

  -- moderation
  execute format(as_user, o);
  begin perform public.admin_set_review_status((select id from public.reviews where reviewer_id = r2), 'hidden');
    rep := rep || 'FAIL non-admin moderated' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Not allowed%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'only an admin can moderate reviews' || E'\n'; end;
  execute format(as_user, a);
  perform public.admin_set_review_status((select id from public.reviews where reviewer_id = r2), 'hidden');
  select rating_avg, rating_count into avg, cnt from public.profiles where id = h;
  rep := rep || case when avg = 5.00 and cnt = 1 then 'PASS ' else 'FAIL ' end || 'hiding a review removes it from the rating' || E'\n';
  execute 'set local role authenticated';
  execute format(as_user, o);
  select count(*) into n from public.reviews where reviewer_id = r2;
  execute format(as_user, r2);
  select count(*) into n2 from public.reviews where reviewer_id = r2;
  execute 'reset role';
  rep := rep || case when n = 0 and n2 = 1 then 'PASS ' else 'FAIL ' end || 'a hidden review is invisible to others but its author still sees it' || E'\n';

  -- short or old rides cannot be reviewed
  execute format(as_user, h);
  ride2 := public.create_ride(lengeri, moran, '{}', now() + interval '1 hour', v1, 2, 20, null);
  execute format(as_user, r1); bk3 := public.request_booking(ride2, lengeri, moran, 1, null);
  execute format(as_user, h);  perform public.accept_booking(bk3); perform public.start_ride(ride2); perform public.finish_ride(ride2);
  execute format(as_user, r1);
  begin perform public.submit_review(ride2, h, 5, null); rep := rep || 'FAIL reviewed a 0-minute ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%too short%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a ride finished within minutes cannot be used to farm reviews' || E'\n'; end;
  update public.rides set started_at = now() - interval '50 days', completed_at = now() - interval '49 days' where id = ride2;
  begin perform public.submit_review(ride2, h, 5, null); rep := rep || 'FAIL reviewed an old ride' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%ended%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'reviews close 30 days after the ride' || E'\n'; end;

  -- ===== 11. admin can revoke, and badges follow =====
  execute format(as_user, h);
  ride2 := public.create_ride(lengeri, moran, '{}', now() + interval '5 hours', v1, 2, 20, null);
  execute format(as_user, a); perform public.admin_review_vehicle(v1, 'rejected', 'Plate does not match the RC');
  select vehicle_verified into st from public.rides where id = ride2;
  rep := rep || case when st = 'false' or st = 'f' then 'PASS ' else 'FAIL ' end || 'if an admin rejects a vehicle, the badge disappears from its open rides' || E'\n';
  execute format(as_user, h);
  begin perform public.delete_vehicle(v1); rep := rep || 'FAIL deleted a vehicle in use' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%not finished%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'a vehicle used by an unfinished ride cannot be deleted' || E'\n'; end;
  perform public.cancel_ride(ride2);
  perform public.delete_vehicle(v1);
  rep := rep || 'PASS once its rides are over, a vehicle can be removed' || E'\n';
  execute format(as_user, a); perform public.admin_review_identity(h, 'rejected', 'Name does not match');
  select identity_verified into st from public.profiles where id = h;
  rep := rep || case when st = 'false' or st = 'f' then 'PASS ' else 'FAIL ' end || 'an admin can withdraw the verified badge' || E'\n';
  execute format(as_user, h);
  begin perform public.create_ride(lengeri, moran, '{}', now() + interval '2 hours', v2, 1, 20, null);
    rep := rep || 'FAIL posted after identity was withdrawn' || E'\n';
  exception when others then rep := rep || case when sqlerrm like '%Verify your identity%' then 'PASS ' else 'FAIL (' || sqlerrm || ') ' end || 'posting stops when identity verification is withdrawn' || E'\n'; end;

  -- ===== 12. document storage and permissions =====
  select count(*) into n from storage.buckets where id = 'verification-docs' and public = false;
  rep := rep || case when n = 1 then 'PASS ' else 'FAIL ' end || 'the document bucket is private' || E'\n';
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'docs %';
  rep := rep || case when n = 4 then 'PASS ' else 'FAIL ' end || 'document access rules exist (upload, read own, admin read, delete own)' || E'\n';
  rep := rep || case when not has_function_privilege('anon', 'public.submit_review(uuid,uuid,integer,text)', 'execute')
                      and not has_function_privilege('anon', 'public.admin_review_identity(uuid,text,text)', 'execute')
                      and has_function_privilege('anon', 'public.get_shared_trip(text)', 'execute') then 'PASS ' else 'FAIL ' end
         || 'logged-out visitors can open a shared trip and nothing else' || E'\n';
  rep := rep || case when not has_table_privilege('anon', 'public.identity_verifications', 'select')
                      and not has_table_privilege('authenticated', 'public.vehicles', 'update')
                      and not has_table_privilege('authenticated', 'public.trip_shares', 'insert') then 'PASS ' else 'FAIL ' end
         || 'tables holding documents, vehicles and share links cannot be written directly' || E'\n';

  pass := (length(rep) - length(replace(rep, 'PASS', ''))) / 4;
  fail := (length(rep) - length(replace(rep, 'FAIL', ''))) / 4;
  raise exception E'\n===== Jaapiva V2 TRUST & SAFETY TEST REPORT (test data rolled back) =====\n% passed, % failed\n\n%', pass, fail, rep;
end $$;
