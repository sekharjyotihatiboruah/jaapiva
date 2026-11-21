-- Jaapiva Step 11: real stops, Dibrugarh points, usual roads, alternative routes.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. NEW COLUMNS
------------------------------------------------------------
alter table public.places add column parent_id integer references public.places(id);
alter table public.rides  add column route_note text check (char_length(route_note) <= 200);

------------------------------------------------------------
-- 2. NEW STOPS (towns, then points inside Dibrugarh)
------------------------------------------------------------
insert into public.places (name, sort_order) values ('Bamunbari', 10), ('Sivasagar', 11)
  on conflict (name) do nothing;

insert into public.places (name, parent_id, sort_order)
select v.name, d.id, v.ord
from (values ('Khanikar Chariali', 20),
             ('AMCH (Assam Medical College and Hospital)', 21),
             ('Dibrugarh University', 22),
             ('Thana Chariali', 23)) as v(name, ord)
cross join (select id from public.places where name = 'Dibrugarh') d
on conflict (name) do nothing;

------------------------------------------------------------
-- 3. USUAL ROADS ("corridors"): used only to suggest stops. Drivers can always change them.
--    Add more roads later by inserting rows here. No app update needed.
------------------------------------------------------------
create table public.corridors (
  id   integer generated always as identity primary key,
  name text not null unique
);
create table public.corridor_stops (
  corridor_id integer not null references public.corridors(id) on delete cascade,
  place_id    integer not null references public.places(id),
  seq         integer not null,
  primary key (corridor_id, seq),
  unique (corridor_id, place_id)
);
alter table public.corridors      enable row level security;
alter table public.corridor_stops enable row level security;
create policy corridors_read      on public.corridors      for select to authenticated using (true);
create policy corridor_stops_read on public.corridor_stops for select to authenticated using (true);
revoke all on public.corridors, public.corridor_stops from anon;
revoke insert, update, delete, truncate on public.corridors, public.corridor_stops from authenticated;

insert into public.corridors (name) values ('Lengeri to Sivasagar road'), ('Lengeri to Dibrugarh road');

insert into public.corridor_stops (corridor_id, place_id, seq)
select c.id, p.id, s.ord
from (values
  ('Lengeri to Sivasagar road', 'Lengeri',           0),
  ('Lengeri to Sivasagar road', 'Bamunbari',         1),
  ('Lengeri to Sivasagar road', 'Moran',             2),
  ('Lengeri to Sivasagar road', 'Sepon',             3),
  ('Lengeri to Sivasagar road', 'Dimow',             4),
  ('Lengeri to Sivasagar road', 'Sivasagar',         5),
  ('Lengeri to Dibrugarh road', 'Lengeri',           0),
  ('Lengeri to Dibrugarh road', 'Khanikar Chariali', 1),
  ('Lengeri to Dibrugarh road', 'Dibrugarh',         2)
) as s(cname, pname, ord)
join public.corridors c on c.name = s.cname
join public.places    p on p.name = s.pname;

------------------------------------------------------------
-- 4. POSTING A RIDE: now accepts an optional "which road" note
------------------------------------------------------------
drop function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text);

create function public.create_ride(
  p_origin integer, p_dest integer, p_via integer[], p_departs timestamptz,
  p_vehicle text, p_seats integer, p_fare integer, p_notes text, p_route_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_id uuid; v_seq integer := 1; v_place integer; v_via integer[] := coalesce(p_via, '{}');
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then raise exception 'Your account is suspended'; end if;
  if p_origin = p_dest then raise exception 'Start and end must be different'; end if;
  if cardinality(v_via) > 8 then raise exception 'Too many intermediate stops'; end if;
  if p_origin = any(v_via) or p_dest = any(v_via)
     or cardinality(v_via) <> (select count(distinct x) from unnest(v_via) x) then
    raise exception 'Each stop can appear only once';
  end if;
  if (select count(*) from public.places where is_active and id = any(array_cat(array[p_origin, p_dest], v_via)))
     <> 2 + cardinality(v_via) then raise exception 'Unknown stop'; end if;
  if p_departs <= now() or p_departs > now() + interval '60 days' then raise exception 'Departure time must be in the next 60 days'; end if;

  insert into public.rides (driver_id, origin_place_id, destination_place_id, departs_at, vehicle_type,
                            seats_total, seats_available, fuel_contribution_inr, pickup_notes, route_note)
  values (v_uid, p_origin, p_dest, p_departs, p_vehicle, p_seats, p_seats, p_fare,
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

revoke all on function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text,text) from public, anon;
grant execute on function public.create_ride(integer,integer,integer[],timestamptz,text,integer,integer,text,text) to authenticated;

------------------------------------------------------------
-- 5. SEARCH: a point inside a town (e.g. AMCH) also finds rides to the town itself (e.g. Dibrugarh).
--    The result says whether the match is exact, so the app can tell the rider to ask the driver.
------------------------------------------------------------
drop function public.search_rides(integer,integer,date,integer);

create function public.search_rides(p_origin integer, p_dest integer, p_date date, p_seats integer default 1)
returns table (ride_id uuid, driver_name text, departs_at timestamptz, vehicle_type text, seats_available integer,
               fuel_contribution_inr integer, pickup_notes text, route_note text, ride_from text, ride_to text,
               match_pickup integer, match_drop integer, pickup_exact boolean, drop_exact boolean)
language sql stable set search_path = public as $$
  select * from (
    select distinct on (r.id)
           r.id as ride_id, p.display_name as driver_name, r.departs_at, r.vehicle_type, r.seats_available,
           r.fuel_contribution_inr, r.pickup_notes, r.route_note, orig.name as ride_from, dest.name as ride_to,
           so.place_id as match_pickup, sd.place_id as match_drop, o.exact as pickup_exact, d.exact as drop_exact
    from public.rides r
    join public.ride_stops so on so.ride_id = r.id
    join (select p_origin as id, true as exact
          union all
          select parent_id, false from public.places where id = p_origin and parent_id is not null) o on o.id = so.place_id
    join public.ride_stops sd on sd.ride_id = r.id and sd.seq > so.seq
    join (select p_dest as id, true as exact
          union all
          select parent_id, false from public.places where id = p_dest and parent_id is not null) d on d.id = sd.place_id
    join public.profiles p on p.id = r.driver_id and not p.is_suspended
    join public.places orig on orig.id = r.origin_place_id
    join public.places dest on dest.id = r.destination_place_id
    where r.status = 'open'
      and r.driver_id <> auth.uid()
      and r.seats_available >= greatest(p_seats, 1)
      and r.departs_at > now()
      and r.departs_at >= (p_date::timestamp at time zone 'Asia/Kolkata')
      and r.departs_at <  ((p_date + 1)::timestamp at time zone 'Asia/Kolkata')
    order by r.id, o.exact desc, d.exact desc
  ) m
  order by m.departs_at
  limit 50;
$$;

revoke all on function public.search_rides(integer,integer,date,integer) from public, anon;
grant execute on function public.search_rides(integer,integer,date,integer) to authenticated;
