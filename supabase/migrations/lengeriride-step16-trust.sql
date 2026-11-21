-- Jaapiva V2: Trust & Safety upgrade.
-- Identity and vehicle verification, ratings and reviews, trusted contacts, private trip-share links.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.
-- Nothing is deleted. Existing rides, bookings, notifications and profiles are untouched.
-- IMPORTANT: after this, a host can post new rides only with an approved identity and an approved vehicle.

------------------------------------------------------------
-- 1. PROFILE FIELDS (public: badges and rating). Users cannot edit these: the existing column grant covers only name, photo and bio.
------------------------------------------------------------
alter table public.profiles add column identity_verified boolean not null default false;
alter table public.profiles add column rating_avg numeric(3,2);
alter table public.profiles add column rating_count integer not null default 0;

------------------------------------------------------------
-- 2. IDENTITY VERIFICATION (one application per person; "Not submitted" means no row)
--    Driving licence is deliberately not collected.
------------------------------------------------------------
create table public.identity_verifications (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  full_name    text not null check (char_length(full_name) between 2 and 80),
  id_type      text not null check (id_type in ('aadhaar','voter_id','pan','passport')),
  id_path      text not null,
  selfie_path  text not null,
  status       text not null default 'pending'
               check (status in ('pending','under_review','verified','rejected','resubmission_required')),
  reason       text check (reason is null or char_length(reason) <= 300),
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  submitted_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
alter table public.identity_verifications enable row level security;
create policy identity_read on public.identity_verifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.identity_verifications from anon;
revoke insert, update, delete, truncate on public.identity_verifications from authenticated;

------------------------------------------------------------
-- 3. VEHICLES (a host can have several; each is reviewed on its own)
------------------------------------------------------------
create table public.vehicles (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.profiles(id) on delete cascade,
  type         text not null check (type in ('car','bike','scooty')),
  reg_number   text not null check (upper(regexp_replace(reg_number, '[^A-Za-z0-9]', '', 'g')) ~ '^[A-Z0-9]{6,12}$'),
  reg_norm     text generated always as (upper(regexp_replace(reg_number, '[^A-Za-z0-9]', '', 'g'))) stored,
  model        text not null check (char_length(model) between 2 and 40),
  colour       text not null check (char_length(colour) between 2 and 30),
  rc_path      text not null,
  status       text not null default 'pending'
               check (status in ('pending','under_review','verified','rejected','resubmission_required')),
  reason       text check (reason is null or char_length(reason) <= 300),
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  submitted_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create unique index vehicles_one_registration on public.vehicles (reg_norm);
create index vehicles_owner_idx on public.vehicles (owner_id);
alter table public.vehicles enable row level security;
create policy vehicles_read on public.vehicles for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
revoke all on public.vehicles from anon;
revoke insert, update, delete, truncate on public.vehicles from authenticated;

-- Rides remember which vehicle was used. Older rides have none.
alter table public.rides add column vehicle_id uuid references public.vehicles(id) on delete set null;
alter table public.rides add column vehicle_verified boolean not null default false;
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.rides'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%vehicle_type%'
  loop
    execute format('alter table public.rides drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.rides add constraint rides_vehicle_type_check check (vehicle_type in ('bike','car','auto_van','scooty'));

-- Keep the public "verified vehicle" badge on open rides in step with the review result.
create function public.trg_vehicle_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    update public.rides set vehicle_verified = (new.status = 'verified')
    where vehicle_id = new.id and status in ('open','full','started');
  end if;
  return null;
end $$;
create trigger vehicles_status_sync after update of status on public.vehicles
  for each row execute function public.trg_vehicle_status();

------------------------------------------------------------
-- 4. SUBMITTING (the only way in: functions check ownership and the allowed status changes)
------------------------------------------------------------
create function public.my_phone_verified() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users where id = auth.uid() and phone_confirmed_at is not null);
$$;

create function public.submit_identity(p_full_name text, p_id_type text, p_id_path text, p_selfie_path text) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); cur text;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_id_path not like v_uid::text || '/%' or p_selfie_path not like v_uid::text || '/%'
     or p_id_path like '%..%' or p_selfie_path like '%..%' then raise exception 'Invalid document'; end if;
  select status into cur from public.identity_verifications where user_id = v_uid;
  if cur in ('pending','under_review','verified') then
    raise exception 'Your identity application is already %', replace(cur, '_', ' ');
  end if;
  insert into public.identity_verifications (user_id, full_name, id_type, id_path, selfie_path, status, reason, reviewed_by, reviewed_at, submitted_at)
  values (v_uid, trim(p_full_name), p_id_type, p_id_path, p_selfie_path, 'pending', null, null, null, now())
  on conflict (user_id) do update
    set full_name = excluded.full_name, id_type = excluded.id_type, id_path = excluded.id_path, selfie_path = excluded.selfie_path,
        status = 'pending', reason = null, reviewed_by = null, reviewed_at = null, submitted_at = now();
end $$;

create function public.submit_vehicle(p_id uuid, p_type text, p_reg text, p_model text, p_colour text, p_rc_path text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid; cur text;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_rc_path not like v_uid::text || '/%' or p_rc_path like '%..%' then raise exception 'Invalid document'; end if;
  if p_id is null then
    if (select count(*) from public.vehicles where owner_id = v_uid) >= 5 then raise exception 'You can add up to 5 vehicles'; end if;
    insert into public.vehicles (owner_id, type, reg_number, model, colour, rc_path)
    values (v_uid, p_type, trim(p_reg), trim(p_model), trim(p_colour), p_rc_path) returning id into v_id;
  else
    select status into cur from public.vehicles where id = p_id and owner_id = v_uid;
    if not found then raise exception 'Vehicle not found'; end if;
    if cur not in ('rejected','resubmission_required') then raise exception 'This vehicle cannot be edited right now'; end if;
    update public.vehicles
       set type = p_type, reg_number = trim(p_reg), model = trim(p_model), colour = trim(p_colour), rc_path = p_rc_path,
           status = 'pending', reason = null, reviewed_by = null, reviewed_at = null, submitted_at = now()
     where id = p_id;
    v_id := p_id;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'This registration number is already registered';
end $$;

create function public.delete_vehicle(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.vehicles where id = p_id and owner_id = auth.uid()) then raise exception 'Vehicle not found'; end if;
  if exists (select 1 from public.rides where vehicle_id = p_id and status in ('open','full','started')) then
    raise exception 'This vehicle is used by a ride that has not finished yet';
  end if;
  delete from public.vehicles where id = p_id;
end $$;

------------------------------------------------------------
-- 5. ONLY VERIFIED HOSTS WITH A VERIFIED VEHICLE CAN POST RIDES
------------------------------------------------------------
drop function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text,text);

create function public.create_ride(
  p_origin integer, p_dest integer, p_via integer[], p_departs timestamptz,
  p_vehicle_id uuid, p_seats integer, p_fare integer, p_notes text, p_route_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_id uuid; v_seq integer := 1; v_place integer; v_via integer[] := coalesce(p_via, '{}');
  v public.vehicles;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then raise exception 'Your account is suspended'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and identity_verified) then
    raise exception 'Verify your identity before posting rides'; end if;
  select * into v from public.vehicles where id = p_vehicle_id and owner_id = v_uid and status = 'verified';
  if not found then raise exception 'Choose one of your verified vehicles'; end if;
  if v.type in ('bike','scooty') and p_seats > 1 then raise exception 'A two-wheeler can carry one Dost'; end if;
  if v.type = 'car' and p_seats > 6 then raise exception 'A car can offer up to 6 seats'; end if;
  if p_origin = p_dest then raise exception 'Start and end must be different'; end if;
  if cardinality(v_via) > 8 then raise exception 'Too many intermediate stops'; end if;
  if p_origin = any(v_via) or p_dest = any(v_via)
     or cardinality(v_via) <> (select count(distinct x) from unnest(v_via) x) then
    raise exception 'Each stop can appear only once';
  end if;
  if (select count(*) from public.places where is_active and id = any(array_cat(array[p_origin, p_dest], v_via)))
     <> 2 + cardinality(v_via) then raise exception 'Unknown stop'; end if;
  if p_departs <= now() or p_departs > now() + interval '60 days' then raise exception 'Departure time must be in the next 60 days'; end if;

  insert into public.rides (driver_id, origin_place_id, destination_place_id, departs_at, vehicle_type, vehicle_id, vehicle_verified,
                            seats_total, seats_available, fuel_contribution_inr, pickup_notes, route_note)
  values (v_uid, p_origin, p_dest, p_departs, v.type, v.id, true, p_seats, p_seats, p_fare,
          nullif(trim(p_notes), ''), nullif(trim(p_route_note), ''))
  returning id into v_id;

  insert into public.ride_stops values (v_id, p_origin, 0);
  foreach v_place in array v_via loop
    insert into public.ride_stops values (v_id, v_place, v_seq);
    v_seq := v_seq + 1;
  end loop;
  insert into public.ride_stops values (v_id, p_dest, v_seq);
  return v_id;
end $$;

-- What a viewer may know about the vehicle on a ride. The registration plate is for the host and accepted riders only.
create function public.ride_vehicle(p_ride uuid)
returns table (vehicle_type text, model text, colour text, verified boolean, reg_number text)
language sql stable security definer set search_path = public as $$
  select v.type, v.model, v.colour, (v.status = 'verified'),
         case when r.driver_id = auth.uid() or public.is_admin()
                   or exists (select 1 from public.bookings b where b.ride_id = r.id and b.passenger_id = auth.uid() and b.status = 'accepted')
              then v.reg_number end
  from public.rides r join public.vehicles v on v.id = r.vehicle_id
  where r.id = p_ride;
$$;

------------------------------------------------------------
-- 6. ADMIN REVIEW (reasons are required when rejecting or asking for a resubmission)
------------------------------------------------------------
create function public.admin_list_identity(p_status text default 'open')
returns table (user_id uuid, display_name text, avatar_url text, full_name text, id_type text, id_path text, selfie_path text,
               status text, reason text, submitted_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select i.user_id, p.display_name, p.avatar_url, i.full_name, i.id_type, i.id_path, i.selfie_path, i.status, i.reason, i.submitted_at
    from public.identity_verifications i join public.profiles p on p.id = i.user_id
    where p_status = 'all' or (p_status = 'open' and i.status in ('pending','under_review')) or i.status = p_status
    order by i.submitted_at desc limit 100;
end $$;

create function public.admin_review_identity(p_user uuid, p_decision text, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_decision not in ('under_review','verified','rejected','resubmission_required') then raise exception 'Unknown decision'; end if;
  if p_decision in ('rejected','resubmission_required') and char_length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Please give a reason'; end if;
  update public.identity_verifications
     set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
         reason = case when p_decision in ('rejected','resubmission_required') then left(trim(p_reason), 300) else null end
   where user_id = p_user;
  if not found then raise exception 'Application not found'; end if;
  update public.profiles set identity_verified = (p_decision = 'verified') where id = p_user;
end $$;

create function public.admin_list_vehicles(p_status text default 'open')
returns table (id uuid, owner_id uuid, owner_name text, owner_identity_verified boolean, type text, reg_number text, model text,
               colour text, rc_path text, status text, reason text, submitted_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select v.id, v.owner_id, p.display_name, p.identity_verified, v.type, v.reg_number, v.model, v.colour, v.rc_path, v.status, v.reason, v.submitted_at
    from public.vehicles v join public.profiles p on p.id = v.owner_id
    where p_status = 'all' or (p_status = 'open' and v.status in ('pending','under_review')) or v.status = p_status
    order by v.submitted_at desc limit 100;
end $$;

create function public.admin_review_vehicle(p_vehicle uuid, p_decision text, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_decision not in ('under_review','verified','rejected','resubmission_required') then raise exception 'Unknown decision'; end if;
  if p_decision in ('rejected','resubmission_required') and char_length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Please give a reason'; end if;
  update public.vehicles
     set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
         reason = case when p_decision in ('rejected','resubmission_required') then left(trim(p_reason), 300) else null end
   where id = p_vehicle;
  if not found then raise exception 'Vehicle not found'; end if;
end $$;

------------------------------------------------------------
-- 7. RATINGS AND REVIEWS
------------------------------------------------------------
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  ride_id     uuid not null references public.rides(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (comment is null or char_length(comment) <= 500),
  status      text not null default 'visible' check (status in ('visible','hidden')),
  created_at  timestamptz not null default now(),
  check (reviewer_id <> reviewee_id),
  unique (ride_id, reviewer_id, reviewee_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);
alter table public.reviews enable row level security;
create policy reviews_read on public.reviews for select to authenticated
  using (status = 'visible' or reviewer_id = auth.uid() or public.is_admin());
revoke all on public.reviews from anon;
revoke insert, update, delete, truncate on public.reviews from authenticated;

create function public.trg_review_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(new.reviewee_id, old.reviewee_id);
begin
  update public.profiles p
     set rating_avg   = (select round(avg(rating)::numeric, 2) from public.reviews where reviewee_id = v and status = 'visible'),
         rating_count = (select count(*) from public.reviews where reviewee_id = v and status = 'visible')
   where p.id = v;
  return null;
end $$;
create trigger reviews_rating after insert or update of status, rating or delete on public.reviews
  for each row execute function public.trg_review_rating();

-- Only the host and the accepted riders of a COMPLETED ride can review each other, once each, within 30 days.
create function public.submit_review(p_ride uuid, p_reviewee uuid, p_rating integer, p_comment text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); r public.rides; ok boolean; v_id uuid;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose 1 to 5 stars'; end if;
  if p_reviewee = v_uid then raise exception 'You cannot review yourself'; end if;
  select * into r from public.rides where id = p_ride;
  if not found or r.status <> 'completed' then raise exception 'You can review a ride once it is completed'; end if;
  if r.completed_at < now() - interval '30 days' then raise exception 'The review period for this ride has ended'; end if;
  if r.started_at is null or r.completed_at - r.started_at < interval '5 minutes' then
    raise exception 'This ride was too short to be reviewed'; end if;
  ok := (r.driver_id = v_uid and exists (select 1 from public.bookings
                                         where ride_id = p_ride and passenger_id = p_reviewee and status = 'accepted'))
     or (p_reviewee = r.driver_id and exists (select 1 from public.bookings
                                              where ride_id = p_ride and passenger_id = v_uid and status = 'accepted'));
  if not ok then raise exception 'Only the host and Dosts of this ride can review each other'; end if;
  insert into public.reviews (ride_id, reviewer_id, reviewee_id, rating, comment)
  values (p_ride, v_uid, p_reviewee, p_rating, nullif(left(trim(coalesce(p_comment, '')), 500), ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You have already reviewed this person for this ride';
end $$;

create function public.admin_list_reviews(p_limit integer default 50)
returns table (id uuid, ride_id uuid, rating smallint, comment text, status text, created_at timestamptz, reviewer_name text, reviewee_name text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select rv.id, rv.ride_id, rv.rating, rv.comment, rv.status, rv.created_at, a.display_name, b.display_name
    from public.reviews rv join public.profiles a on a.id = rv.reviewer_id join public.profiles b on b.id = rv.reviewee_id
    order by rv.created_at desc limit least(greatest(p_limit, 1), 200);
end $$;

create function public.admin_set_review_status(p_review uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('visible','hidden') then raise exception 'Unknown status'; end if;
  update public.reviews set status = p_status where id = p_review;
  if not found then raise exception 'Review not found'; end if;
end $$;

------------------------------------------------------------
-- 8. TRUSTED CONTACTS (private to their owner)
------------------------------------------------------------
create table public.trusted_contacts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 60),
  phone      text not null check (phone ~ '^[0-9]{10,15}$'),
  created_at timestamptz not null default now()
);
alter table public.trusted_contacts enable row level security;
create policy contacts_read   on public.trusted_contacts for select to authenticated using (user_id = auth.uid());
create policy contacts_insert on public.trusted_contacts for insert to authenticated with check (user_id = auth.uid());
create policy contacts_update on public.trusted_contacts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy contacts_delete on public.trusted_contacts for delete to authenticated using (user_id = auth.uid());
revoke all on public.trusted_contacts from anon;
revoke truncate on public.trusted_contacts from authenticated;

create function public.trg_contacts_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.trusted_contacts where user_id = new.user_id) >= 5 then
    raise exception 'You can keep up to 5 trusted contacts';
  end if;
  return new;
end $$;
create trigger contacts_limit before insert on public.trusted_contacts
  for each row execute function public.trg_contacts_limit();

------------------------------------------------------------
-- 9. TRIP SHARING: private, revocable, time-limited links
------------------------------------------------------------
create table public.trip_shares (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  ride_id    uuid not null references public.rides(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete cascade,
  contact_id uuid references public.trusted_contacts(id) on delete set null,
  token      text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index trip_shares_ride_idx on public.trip_shares (ride_id, user_id);
alter table public.trip_shares enable row level security;
create policy shares_read on public.trip_shares for select to authenticated using (user_id = auth.uid());
revoke all on public.trip_shares from anon;
revoke insert, update, delete, truncate on public.trip_shares from authenticated;

create function public.create_trip_share(p_ride uuid, p_contact uuid default null, p_hours integer default 12) returns text
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); r public.rides; v_booking uuid; v_token text;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_hours is null or p_hours not between 1 and 48 then raise exception 'Choose a sharing time between 1 and 48 hours'; end if;
  select * into r from public.rides where id = p_ride;
  if not found then raise exception 'Ride not found'; end if;
  if r.status not in ('open','full','started') then raise exception 'A trip can be shared before it starts or while it is on'; end if;
  if r.driver_id <> v_uid then
    select id into v_booking from public.bookings where ride_id = p_ride and passenger_id = v_uid and status = 'accepted';
    if v_booking is null then raise exception 'Only the host and confirmed Dosts can share this trip'; end if;
  end if;
  if p_contact is not null and not exists (select 1 from public.trusted_contacts where id = p_contact and user_id = v_uid) then
    raise exception 'Contact not found'; end if;
  if (select count(*) from public.trip_shares where user_id = v_uid and ride_id = p_ride and revoked_at is null and expires_at > now()) >= 10 then
    raise exception 'Too many active links for this trip. Stop sharing one first'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.trip_shares (user_id, ride_id, booking_id, contact_id, token, expires_at)
  values (v_uid, p_ride, v_booking, p_contact, v_token, now() + make_interval(hours => p_hours));
  return v_token;
end $$;

create function public.revoke_trip_share(p_share uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.trip_shares set revoked_at = coalesce(revoked_at, now()) where id = p_share and user_id = auth.uid();
  if not found then raise exception 'Link not found'; end if;
end $$;

-- What someone with the link sees. No phone numbers, no ids, nothing about other riders.
-- A wrong, stopped or expired link all look the same.
create function public.get_shared_trip(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.trip_shares; r public.rides; v public.vehicles; v_from text; v_to text; v_sharer text; v_host text;
begin
  if p_token is null or char_length(p_token) < 20 then return jsonb_build_object('active', false); end if;
  select * into s from public.trip_shares where token = p_token;
  if not found or s.revoked_at is not null or s.expires_at <= now() then return jsonb_build_object('active', false); end if;
  select * into r from public.rides where id = s.ride_id;
  if not found then return jsonb_build_object('active', false); end if;
  if s.booking_id is not null then
    select pk.name, dp.name into v_from, v_to
    from public.bookings b join public.places pk on pk.id = b.pickup_place_id join public.places dp on dp.id = b.drop_place_id
    where b.id = s.booking_id;
  else
    select o.name, t.name into v_from, v_to
    from public.places o, public.places t where o.id = r.origin_place_id and t.id = r.destination_place_id;
  end if;
  select display_name into v_sharer from public.profiles where id = s.user_id;
  select display_name into v_host from public.profiles where id = r.driver_id;
  select * into v from public.vehicles where id = r.vehicle_id;
  return jsonb_build_object(
    'active', true, 'role', case when s.booking_id is null then 'host' else 'rider' end,
    'sharer', v_sharer, 'host', v_host, 'status', r.status, 'departs_at', r.departs_at, 'started_at', r.started_at,
    'from', v_from, 'to', v_to, 'expires_at', s.expires_at,
    'vehicle', case when v.id is null then jsonb_build_object('type', r.vehicle_type)
                    else jsonb_build_object('type', v.type, 'model', v.model, 'colour', v.colour, 'reg', v.reg_number, 'verified', v.status = 'verified') end);
end $$;

------------------------------------------------------------
-- 10. PRIVATE DOCUMENT STORAGE (IDs, selfies, RC books): not public, owner and admins only
------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy "docs upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "docs read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "docs read for admins" on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs' and public.is_admin());
create policy "docs delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);

------------------------------------------------------------
-- 11. PERMISSIONS (signed-in users only, except the shared-trip page)
------------------------------------------------------------
revoke all on function public.trg_vehicle_status() from public, anon, authenticated;
revoke all on function public.trg_review_rating() from public, anon, authenticated;
revoke all on function public.trg_contacts_limit() from public, anon, authenticated;
revoke all on function public.my_phone_verified() from public, anon;
revoke all on function public.submit_identity(text,text,text,text) from public, anon;
revoke all on function public.submit_vehicle(uuid,text,text,text,text,text) from public, anon;
revoke all on function public.delete_vehicle(uuid) from public, anon;
revoke all on function public.create_ride(integer,integer,integer[],timestamptz,uuid,integer,integer,text,text) from public, anon;
revoke all on function public.ride_vehicle(uuid) from public, anon;
revoke all on function public.admin_list_identity(text) from public, anon;
revoke all on function public.admin_review_identity(uuid,text,text) from public, anon;
revoke all on function public.admin_list_vehicles(text) from public, anon;
revoke all on function public.admin_review_vehicle(uuid,text,text) from public, anon;
revoke all on function public.submit_review(uuid,uuid,integer,text) from public, anon;
revoke all on function public.admin_list_reviews(integer) from public, anon;
revoke all on function public.admin_set_review_status(uuid,text) from public, anon;
revoke all on function public.create_trip_share(uuid,uuid,integer) from public, anon;
revoke all on function public.revoke_trip_share(uuid) from public, anon;
revoke all on function public.get_shared_trip(text) from public;
grant execute on function public.my_phone_verified() to authenticated;
grant execute on function public.submit_identity(text,text,text,text) to authenticated;
grant execute on function public.submit_vehicle(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.delete_vehicle(uuid) to authenticated;
grant execute on function public.create_ride(integer,integer,integer[],timestamptz,uuid,integer,integer,text,text) to authenticated;
grant execute on function public.ride_vehicle(uuid) to authenticated;
grant execute on function public.admin_list_identity(text) to authenticated;
grant execute on function public.admin_review_identity(uuid,text,text) to authenticated;
grant execute on function public.admin_list_vehicles(text) to authenticated;
grant execute on function public.admin_review_vehicle(uuid,text,text) to authenticated;
grant execute on function public.submit_review(uuid,uuid,integer,text) to authenticated;
grant execute on function public.admin_list_reviews(integer) to authenticated;
grant execute on function public.admin_set_review_status(uuid,text) to authenticated;
grant execute on function public.create_trip_share(uuid,uuid,integer) to authenticated;
grant execute on function public.revoke_trip_share(uuid) to authenticated;
grant execute on function public.get_shared_trip(text) to anon, authenticated;   -- the page that trusted contacts open without an account
