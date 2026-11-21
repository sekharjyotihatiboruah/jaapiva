begin;

alter table public.rides
  add column origin_label text check (char_length(btrim(origin_label)) between 1 and 80),
  add column destination_label text check (char_length(btrim(destination_label)) between 1 and 80);

-- Keep route matching and bookings on the existing place IDs.
-- Reuse create_ride so verification, stop order and posting controls still apply.
create function public.create_ride_with_locations(
  p_origin integer, p_dest integer, p_via integer[], p_departs timestamptz,
  p_vehicle_id uuid, p_seats integer, p_fare integer, p_notes text,
  p_route_note text, p_origin_label text, p_destination_label text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_ride uuid;
begin
  v_ride := public.create_ride(
    p_origin, p_dest, p_via, p_departs, p_vehicle_id, p_seats, p_fare,
    p_notes, p_route_note
  );

  update public.rides
  set origin_label = nullif(btrim(p_origin_label), ''),
      destination_label = nullif(btrim(p_destination_label), '')
  where id = v_ride;

  return v_ride;
end;
$$;

revoke all on function public.create_ride_with_locations(integer,integer,integer[],timestamptz,uuid,integer,integer,text,text,text,text)
  from public, anon;
grant execute on function public.create_ride_with_locations(integer,integer,integer[],timestamptz,uuid,integer,integer,text,text,text,text)
  to authenticated;

commit;
