-- Jaapiva Step 2: schema, security (RLS) and booking logic.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. TABLES
------------------------------------------------------------
create table public.places (
  id         integer generated always as identity primary key,
  name       text not null unique,
  lat        double precision,            -- optional, filled in later
  lng        double precision,
  sort_order integer not null default 0,
  is_active  boolean not null default true
);

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Neighbour' check (char_length(display_name) between 2 and 60),
  is_suspended boolean not null default false,
  created_at   timestamptz not null default now()
);

-- Phone numbers live here. No policies exist, so apps can never read this table directly.
create table public.user_private (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  phone      text unique check (phone ~ '^[0-9]{10,15}$'),
  created_at timestamptz not null default now()
);

create table public.rides (
  id                    uuid primary key default gen_random_uuid(),
  driver_id             uuid not null references public.profiles(id),
  origin_place_id       integer not null references public.places(id),
  destination_place_id  integer not null references public.places(id),
  departs_at            timestamptz not null,
  vehicle_type          text not null check (vehicle_type in ('bike','car','auto_van')),
  seats_total           integer not null check (seats_total between 1 and 8),
  seats_available       integer not null check (seats_available >= 0),
  fuel_contribution_inr integer check (fuel_contribution_inr between 0 and 2000),
  pickup_notes          text check (char_length(pickup_notes) <= 200),
  status                text not null default 'open' check (status in ('open','full','cancelled')),
  created_at            timestamptz not null default now(),
  check (origin_place_id <> destination_place_id),
  check (seats_available <= seats_total)
);
create index rides_search_idx on public.rides (status, departs_at);

-- Ordered route of each ride: origin = seq 0, then intermediate stops, then destination.
create table public.ride_stops (
  ride_id  uuid not null references public.rides(id) on delete cascade,
  place_id integer not null references public.places(id),
  seq      integer not null check (seq >= 0),
  primary key (ride_id, seq),
  unique (ride_id, place_id)
);

create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  ride_id         uuid not null references public.rides(id) on delete cascade,
  passenger_id    uuid not null references public.profiles(id),
  pickup_place_id integer not null references public.places(id),
  drop_place_id   integer not null references public.places(id),
  seats_requested integer not null default 1 check (seats_requested between 1 and 4),
  message         text check (char_length(message) <= 200),
  status          text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at      timestamptz not null default now(),
  decided_at      timestamptz
);
create unique index one_active_booking_per_ride
  on public.bookings (ride_id, passenger_id) where status in ('pending','accepted');
create index bookings_passenger_idx on public.bookings (passenger_id, status);

create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid not null default auth.uid() references public.profiles(id),
  reported_user_id uuid not null references public.profiles(id),
  ride_id          uuid references public.rides(id) on delete set null,
  booking_id       uuid references public.bookings(id) on delete set null,
  reason           text not null check (reason in ('no_show','unsafe','harassment','fraud','other')),
  details          text check (char_length(details) <= 1000),
  status           text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at       timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);

------------------------------------------------------------
-- 2. STOPS (the only seeded data). Add finer pickup points later.
------------------------------------------------------------
insert into public.places (name, sort_order) values
  ('Lengeri',1),('Moran',2),('Dibrugarh',3),('Tingkhong',4),('Naharkatiya',5),
  ('Rajgarh',6),('Khowang',7),('Sepon',8),('Dimow',9);

------------------------------------------------------------
-- 3. NEW USER -> profile + private phone (phone comes from verified login)
------------------------------------------------------------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_private (user_id, phone) values (new.id, nullif(new.phone, ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
------------------------------------------------------------
alter table public.places       enable row level security;
alter table public.profiles     enable row level security;
alter table public.user_private enable row level security;
alter table public.rides        enable row level security;
alter table public.ride_stops   enable row level security;
alter table public.bookings     enable row level security;
alter table public.reports      enable row level security;

create policy places_read   on public.places     for select to authenticated using (true);
create policy profiles_read on public.profiles   for select to authenticated using (true);
create policy profiles_edit on public.profiles   for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy rides_read    on public.rides      for select to authenticated using (true);
create policy stops_read    on public.ride_stops for select to authenticated using (true);

create policy bookings_read on public.bookings for select to authenticated using (
  passenger_id = auth.uid()
  or exists (select 1 from public.rides r where r.id = ride_id and r.driver_id = auth.uid())
);

create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy reports_read   on public.reports for select to authenticated using (reporter_id = auth.uid());

-- No insert/update/delete policies on rides, stops, bookings: changes go only through the functions below.
revoke all on all tables in schema public from anon;
revoke all on public.user_private from authenticated;
revoke insert, update, delete, truncate on public.places, public.rides, public.ride_stops, public.bookings from authenticated;
revoke insert, update, delete, truncate on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;   -- users cannot un-suspend themselves

------------------------------------------------------------
-- 5. RIDE FUNCTIONS
------------------------------------------------------------
create function public.create_ride(
  p_origin integer, p_dest integer, p_via integer[], p_departs timestamptz,
  p_vehicle text, p_seats integer, p_fare integer, p_notes text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_id uuid; v_seq integer := 1; v_place integer; v_via integer[] := coalesce(p_via, '{}');
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then raise exception 'Your account is suspended'; end if;
  if p_origin = p_dest then raise exception 'Start and end must be different'; end if;
  if cardinality(v_via) > 5 then raise exception 'Too many intermediate stops'; end if;
  if p_origin = any(v_via) or p_dest = any(v_via)
     or cardinality(v_via) <> (select count(distinct x) from unnest(v_via) x) then
    raise exception 'Each stop can appear only once';
  end if;
  if (select count(*) from public.places where is_active and id = any(array_cat(array[p_origin, p_dest], v_via)))
     <> 2 + cardinality(v_via) then raise exception 'Unknown stop'; end if;
  if p_departs <= now() or p_departs > now() + interval '60 days' then raise exception 'Departure time must be in the next 60 days'; end if;

  insert into public.rides (driver_id, origin_place_id, destination_place_id, departs_at, vehicle_type,
                            seats_total, seats_available, fuel_contribution_inr, pickup_notes)
  values (v_uid, p_origin, p_dest, p_departs, p_vehicle, p_seats, p_seats, p_fare, nullif(trim(p_notes), ''))
  returning id into v_id;

  insert into public.ride_stops values (v_id, p_origin, 0);
  foreach v_place in array v_via loop
    insert into public.ride_stops values (v_id, v_place, v_seq);
    v_seq := v_seq + 1;
  end loop;
  insert into public.ride_stops values (v_id, p_dest, v_seq);
  return v_id;
end $$;

create function public.cancel_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  select * into r from public.rides where id = p_ride for update;
  if not found or r.driver_id <> auth.uid() then raise exception 'Ride not found'; end if;
  if r.status = 'cancelled' then return; end if;
  update public.rides set status = 'cancelled' where id = p_ride;
  update public.bookings set status = 'cancelled' where ride_id = p_ride and status in ('pending','accepted');
end $$;

-- Search: rides where the passenger's pickup comes BEFORE their drop-off along the driver's route.
create function public.search_rides(p_origin integer, p_dest integer, p_date date, p_seats integer default 1)
returns table (ride_id uuid, driver_name text, departs_at timestamptz, vehicle_type text, seats_available integer,
               fuel_contribution_inr integer, pickup_notes text, ride_from text, ride_to text)
language sql stable set search_path = public as $$
  select r.id, p.display_name, r.departs_at, r.vehicle_type, r.seats_available,
         r.fuel_contribution_inr, r.pickup_notes, o.name, d.name
  from public.rides r
  join public.ride_stops so on so.ride_id = r.id and so.place_id = p_origin
  join public.ride_stops sd on sd.ride_id = r.id and sd.place_id = p_dest and sd.seq > so.seq
  join public.profiles p on p.id = r.driver_id and not p.is_suspended
  join public.places o on o.id = r.origin_place_id
  join public.places d on d.id = r.destination_place_id
  where r.status = 'open'
    and r.driver_id <> auth.uid()
    and r.seats_available >= greatest(p_seats, 1)
    and r.departs_at > now()
    and r.departs_at >= (p_date::timestamp at time zone 'Asia/Kolkata')
    and r.departs_at <  ((p_date + 1)::timestamp at time zone 'Asia/Kolkata')
  order by r.departs_at
  limit 50;
$$;

------------------------------------------------------------
-- 6. BOOKING FUNCTIONS (seats change only here, under a row lock)
------------------------------------------------------------
create function public.request_booking(p_ride uuid, p_pickup integer, p_drop integer, p_seats integer, p_message text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); r public.rides; v_ps integer; v_ds integer; v_id uuid;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then raise exception 'Your account is suspended'; end if;
  select * into r from public.rides where id = p_ride;
  if not found or r.status <> 'open' or r.departs_at <= now() then raise exception 'This ride is not available'; end if;
  if r.driver_id = v_uid then raise exception 'You cannot book your own ride'; end if;
  if r.seats_available < p_seats then raise exception 'Not enough seats left'; end if;
  select seq into v_ps from public.ride_stops where ride_id = p_ride and place_id = p_pickup;
  select seq into v_ds from public.ride_stops where ride_id = p_ride and place_id = p_drop;
  if v_ps is null or v_ds is null or v_ps >= v_ds then raise exception 'Pickup and drop-off do not fit this ride''s route'; end if;
  if exists (select 1 from public.bookings where ride_id = p_ride and passenger_id = v_uid and status in ('pending','accepted')) then
    raise exception 'You already have a request on this ride'; end if;
  if (select count(*) from public.bookings where passenger_id = v_uid and status = 'pending') >= 5 then
    raise exception 'Too many pending requests. Wait for replies first'; end if;
  insert into public.bookings (ride_id, passenger_id, pickup_place_id, drop_place_id, seats_requested, message)
  values (p_ride, v_uid, p_pickup, p_drop, p_seats, nullif(trim(p_message), ''))
  returning id into v_id;
  return v_id;
end $$;

create function public.accept_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; r public.rides;
begin
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Request not found'; end if;
  select * into r from public.rides where id = b.ride_id for update;     -- lock the ride first
  select * into b from public.bookings where id = p_booking for update;  -- then re-read the request
  if r.driver_id <> auth.uid() then raise exception 'Only the Host can accept'; end if;
  if b.status <> 'pending' then raise exception 'This request is no longer pending'; end if;
  if r.status <> 'open' or r.departs_at <= now() then raise exception 'This ride is no longer open'; end if;
  if r.seats_available < b.seats_requested then raise exception 'Not enough seats left'; end if;
  update public.rides
     set seats_available = seats_available - b.seats_requested,
         status = case when seats_available - b.seats_requested = 0 then 'full' else status end
   where id = r.id;
  update public.bookings set status = 'accepted', decided_at = now() where id = b.id;
end $$;

create function public.reject_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; r public.rides;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'Request not found'; end if;
  select * into r from public.rides where id = b.ride_id;
  if r.driver_id <> auth.uid() then raise exception 'Only the Host can reject'; end if;
  if b.status <> 'pending' then raise exception 'This request is no longer pending'; end if;
  update public.bookings set status = 'rejected', decided_at = now() where id = b.id;
end $$;

create function public.cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; r public.rides;
begin
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Request not found'; end if;
  select * into r from public.rides where id = b.ride_id for update;
  select * into b from public.bookings where id = p_booking for update;
  if b.passenger_id <> auth.uid() then raise exception 'Only the Dost can cancel'; end if;
  if b.status not in ('pending','accepted') then raise exception 'This request cannot be cancelled'; end if;
  if b.status = 'accepted' and r.status <> 'cancelled' then      -- give the seats back
    update public.rides
       set seats_available = least(seats_total, seats_available + b.seats_requested),
           status = case when status = 'full' then 'open' else status end
     where id = r.id;
  end if;
  update public.bookings set status = 'cancelled' where id = b.id;
end $$;

-- The ONLY way to see a phone number: accepted booking, and you are the driver or the passenger.
create function public.get_contact(p_booking uuid)
returns table (contact_name text, contact_phone text)
language plpgsql security definer set search_path = public as $$
declare b public.bookings; r public.rides; v_uid uuid := auth.uid(); v_other uuid;
begin
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Not available'; end if;
  select * into r from public.rides where id = b.ride_id;
  if v_uid is null or v_uid not in (b.passenger_id, r.driver_id) then raise exception 'Not available'; end if;
  if b.status <> 'accepted' or r.status = 'cancelled' then raise exception 'Contact is shared only after the Host accepts'; end if;
  v_other := case when v_uid = r.driver_id then b.passenger_id else r.driver_id end;
  return query select p.display_name, u.phone
               from public.profiles p join public.user_private u on u.user_id = p.id
               where p.id = v_other;
end $$;

------------------------------------------------------------
-- 7. FUNCTION PERMISSIONS: signed-in users only
------------------------------------------------------------
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text) from public, anon;
revoke all on function public.cancel_ride(uuid) from public, anon;
revoke all on function public.search_rides(integer,integer,date,integer) from public, anon;
revoke all on function public.request_booking(uuid,integer,integer,integer,text) from public, anon;
revoke all on function public.accept_booking(uuid) from public, anon;
revoke all on function public.reject_booking(uuid) from public, anon;
revoke all on function public.cancel_booking(uuid) from public, anon;
revoke all on function public.get_contact(uuid) from public, anon;
grant execute on function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text) to authenticated;
grant execute on function public.cancel_ride(uuid) to authenticated;
grant execute on function public.search_rides(integer,integer,date,integer) to authenticated;
grant execute on function public.request_booking(uuid,integer,integer,integer,text) to authenticated;
grant execute on function public.accept_booking(uuid) to authenticated;
grant execute on function public.reject_booking(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.get_contact(uuid) to authenticated;
