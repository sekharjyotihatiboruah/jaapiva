import { useDeadlineRefresh } from "./lib/rideDeadline.js";
import RideRoute from "./RideRoute.jsx";
import { rideStopName, routeStops } from "./lib/rideLocations.js";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { VEHICLES, fmtWhen, formatSeatAvailability } from "./lib/format.js";
import { Skeleton, VEHICLE_ICON } from "./lib/ui.jsx";
import { AcceptedRow, RequestRow, RideActions, rideState } from "./RideParts.jsx";
import { StatusTabs, TabEmpty, rideBucket, useStatusTabs } from "./lib/buckets.jsx";

export default function MyRides({ uid, places, notice, refreshKey, onOpenRide, onOpenProfile, onChanged, feeEnabled = false }) {
  const [rides, setRides] = useState(null);
  const [people, setPeople] = useState({});
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase.from("rides")
      .select("id, boarding_verified_at_start, auto_cancelled_at, departs_at, vehicle_type, seats_total, seats_available, fuel_contribution_inr, pickup_notes, route_note, origin_place_id, destination_place_id, origin_label, destination_label, status, ride_stops(place_id, seq), bookings(id, status, seats_requested, message, passenger_id, pickup_place_id, drop_place_id)")
      .eq("driver_id", uid).order("departs_at", { ascending: false });
    if (error) return setError("Could not load your rides.");
    const ids = [...new Set(data.flatMap((r) => r.bookings.map((b) => b.passenger_id)))];
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
      setPeople(Object.fromEntries((ps ?? []).map((p) => [p.id, p])));
    }
    setRides(data);
  }
  useEffect(() => { load(); }, [uid, refreshKey]);
  useDeadlineRefresh(rides, load);
  const changed = () => { load(); onChanged?.(); };

  const nm = (id) => places.find((p) => p.id === id)?.name ?? "?";
  const { tab, select, counts, shown } = useStatusTabs("lr_rides_tab", rides, rideBucket, (r) => r.departs_at);
  useEffect(() => { if (notice) select("open"); }, [notice]);      // a ride you just posted is shown under Open

  return (
    <div>
      {notice && <p className="msg ok" role="status">{notice}</p>}
      {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={() => { setError(""); load(); }}>Try again</button></>}
      {rides === null && !error && <Skeleton />}
      {rides && rides.length === 0 && <div className="empty"><div className="big">🚗</div>No rides posted yet.<br />Heading out soon? Share your empty seats in the Post tab.</div>}
      {rides && rides.length > 0 && <StatusTabs counts={counts} tab={tab} onSelect={select} />}
      {rides && rides.length > 0 && shown.length === 0 && <TabEmpty tab={tab} kind="rides" />}
      {rides && shown.map(({ it: r, b }) => {
        const stopName = (id, side) => rideStopName(r, id, nm, side);
        const stops = [...r.ride_stops].sort((a, c) => a.seq - c.seq).map((s) => s.place_id);
        const route = routeStops(r, stops, nm).map(stop => stop.name);
        const s = rideState(r);
        const pending = r.bookings.filter((x) => x.status === "pending");
        const accepted = r.bookings.filter((x) => x.status === "accepted");
        return (
          <article className={`ride b-${b}`} key={r.id}>
            <div className="top"><strong>{fmtWhen(r.departs_at)}</strong><span className={`badge ${s.toLowerCase()}`}>{s}</span></div>
            <RideRoute names={route} />
            {r.auto_cancelled_at && <p className="hint">Automatically cancelled because the ride didn’t start within one hour of departure.</p>}
            <p className="hint">
              {VEHICLE_ICON[r.vehicle_type]} {VEHICLES[r.vehicle_type]} · {formatSeatAvailability(r.seats_available, r.seats_total)}
              {r.fuel_contribution_inr != null && ` · ₹${r.fuel_contribution_inr} each`}
              {r.pickup_notes && ` · ${r.pickup_notes}`}
            </p>
            {r.route_note && <p className="hint">Road: {r.route_note}</p>}

            {pending.map((x) => <RequestRow key={x.id} b={x} person={people[x.passenger_id]} nm={stopName} onOpenProfile={onOpenProfile} onChanged={changed} />)}
            {accepted.map((x) => <AcceptedRow key={x.id} b={x} person={people[x.passenger_id]} nm={stopName} onOpenProfile={onOpenProfile} rideStatus={r.status} feeEnabled={feeEnabled && !r.boarding_verified_at_start} />)}

            <RideActions ride={r} accepted={accepted} people={people} onChanged={changed} onOpenRide={onOpenRide} />
          </article>
        );
      })}
    </div>
  );
}
