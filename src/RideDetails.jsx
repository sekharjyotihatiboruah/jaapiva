import { useDeadlineRefresh } from "./lib/rideDeadline.js";
import RideRoute from "./RideRoute.jsx";
import { BoardingPin } from "./PlatformFees.jsx";
import { rideStopName, routeStops } from "./lib/rideLocations.js";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import Sheet from "./Sheet.jsx";
import Contact, { canContact } from "./Contact.jsx";
import Report from "./Report.jsx";
import RideReviews from "./Reviews.jsx";
import ShareTrip from "./ShareTrip.jsx";
import { VEHICLES, fmtWhen, formatSeatAvailability } from "./lib/format.js";
import { Avatar, IdBadge, Icon, RatingChip, Skeleton, VEHICLE_ICON, VehicleBadge } from "./lib/ui.jsx";
import { AcceptedRow, CancelRequest, RequestRow, RideActions, rideState } from "./RideParts.jsx";

// One ride, opened straight from a notification or the ongoing-ride banner. Works for the host and for a Traveller.
export default function RideDetails({ rideId, uid, meName, places, refreshKey, onClose, onChanged, onOpenProfile, onSafety }) {
  const [ride, setRide] = useState(null);
  const [people, setPeople] = useState({});
  const [veh, setVeh] = useState(null);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(null);      // the trip summary while the Share screen is open

  const load = useCallback(async () => {
    const [r, v] = await Promise.all([
      supabase.from("rides")
        .select("id, driver_id, auto_cancelled_at, departs_at, status, vehicle_type, vehicle_id, seats_total, seats_available, fuel_contribution_inr, pickup_notes, route_note, origin_place_id, destination_place_id, origin_label, destination_label, profiles(display_name, avatar_url, identity_verified, rating_avg, rating_count), ride_stops(place_id, seq), bookings(id, status, seats_requested, message, passenger_id, pickup_place_id, drop_place_id)")
        .eq("id", rideId).maybeSingle(),
      supabase.rpc("ride_vehicle", { p_ride: rideId }),
    ]);
    if (r.error || !r.data) return setError("This ride is no longer available.");
    const ids = [...new Set(r.data.bookings.map((b) => b.passenger_id))];
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
      setPeople(Object.fromEntries((ps ?? []).map((p) => [p.id, p])));
    }
    setVeh(v.data?.[0] ?? null);
    setRide(r.data);
  }, [rideId]);
  useEffect(() => { load(); }, [load, refreshKey]);
  useDeadlineRefresh([ride], load);
  const changed = () => { load(); onChanged?.(); };
  const nm = (id) => places.find((p) => p.id === id)?.name ?? "?";

  return (
    <>
      <Sheet tall label="Ride details" onClose={onClose}>
        {(close) => (
          <div className="details">
            <h2>Ride details</h2>
            {error && <p className="msg err" role="alert">{error}</p>}
            {!ride && !error && <Skeleton />}
            {ride && (() => {
              const isHost = ride.driver_id === uid;
              const mine = ride.bookings.filter((b) => b.passenger_id === uid);
              const my = mine.find((b) => b.status === "accepted") ?? mine.find((b) => b.status === "pending") ?? mine[0];
              const stops = [...ride.ride_stops].sort((a, b) => a.seq - b.seq).map((s) => s.place_id);
              const stopName = (id, side) => rideStopName(ride, id, nm, side);
              const route = routeStops(ride, stops, nm);
              const names = route.map(stop => stop.name);
              const from = !isHost && my ? Math.max(route.findIndex(stop => stop.id === my.pickup_place_id), 0) : 0;
              const to = !isHost && my ? (my.drop_place_id == null ? names.length - 1 : Math.max(route.findIndex(stop => stop.id === my.drop_place_id), from)) : names.length - 1;
              const state = rideState(ride);
              const pending = ride.bookings.filter((b) => b.status === "pending");
              const accepted = ride.bookings.filter((b) => b.status === "accepted");
              const host = ride.profiles;
              const canShare = (isHost || my?.status === "accepted") && ["open", "full", "started"].includes(ride.status);
              const summary = {
                who: meName ?? "Someone", host: host?.display_name ?? "the host", when: fmtWhen(ride.departs_at),
                from: names[from], to: names[to],
                vehicle: veh ? `${[veh.colour, veh.model].filter(Boolean).join(" ")}${veh.reg_number ? ` (${veh.reg_number})` : ""}` : "",
              };
              return (
                <>
                  <div className="top"><strong>{fmtWhen(ride.departs_at)}</strong><span className={`badge ${state.toLowerCase()}`}>{state}</span></div>
                  <RideRoute names={names} from={from} to={to} />
                  {ride.auto_cancelled_at && <p className="hint">Automatically cancelled because the ride didn’t start within one hour of departure.</p>}
                  <div className="rtop">
                    <button className="avbtn" aria-label={`View ${host?.display_name}'s profile`} onClick={() => onOpenProfile?.(ride.driver_id)}>
                      <Avatar name={host?.display_name} url={host?.avatar_url} size={44} />
                    </button>
                    <div className="who"><strong>{isHost ? "You are hosting this ride" : host?.display_name}</strong>
                      <span className="sub">{VEHICLE_ICON[ride.vehicle_type]} {VEHICLES[ride.vehicle_type]} · {formatSeatAvailability(ride.seats_available, ride.seats_total)}</span></div>
                    <span className="fare">{ride.fuel_contribution_inr != null ? `₹${ride.fuel_contribution_inr}` : "Free"}</span>
                  </div>
                  <div className="badges">
                    {host?.identity_verified && <IdBadge />}
                    {veh?.verified && <VehicleBadge />}
                    <RatingChip avg={host?.rating_avg} count={host?.rating_count} />
                  </div>

                  {veh && (
                    <div className="vehinfo">
                      <span className="vicon" aria-hidden="true">{VEHICLE_ICON[veh.vehicle_type]}</span>
                      <div className="who"><strong>{[veh.colour, veh.model].filter(Boolean).join(" ")}</strong>
                        <span className="sub">{veh.reg_number ? <>Number plate <span className="plate">{veh.reg_number}</span></> : "Number plate is shown once your request is accepted"}</span></div>
                    </div>
                  )}
                  {ride.pickup_notes && <p className="hint">📍 {ride.pickup_notes}</p>}
                  {ride.route_note && <p className="hint">Road: {ride.route_note}</p>}

                  {!isHost && my && (
                    <div className="req ok">
                      <strong>Your request</strong>
                      <RideRoute compact names={[stopName(my.pickup_place_id, "origin"), stopName(my.drop_place_id, "destination")]} />
                      <p className="hint">{my.seats_requested} seat{my.seats_requested > 1 ? "s" : ""} · {my.status}</p>
                      {my.status === "accepted" && ["open", "full"].includes(ride.status) && <BoardingPin bookingId={my.id} />}
                      {canContact(my.status, ride.status) && <Contact bookingId={my.id} peer={host?.display_name || "Host"} />}
                      <Report bookingId={my.id} reportedId={ride.driver_id} />
                      {(my.status === "pending" || my.status === "accepted") && (ride.status === "open" || ride.status === "full") && <CancelRequest b={my} onChanged={changed} />}
                    </div>
                  )}
                  {isHost && (
                    <>
                      {pending.map((b) => <RequestRow key={b.id} b={b} person={people[b.passenger_id]} nm={stopName} onOpenProfile={onOpenProfile} onChanged={changed} />)}
                      {accepted.map((b) => <AcceptedRow key={b.id} b={b} person={people[b.passenger_id]} nm={stopName} onOpenProfile={onOpenProfile} rideStatus={ride.status} />)}
                      <RideActions ride={ride} accepted={accepted} people={people} onChanged={changed} />
                    </>
                  )}

                  <RideReviews ride={ride} uid={uid} people={people} onChanged={onChanged} />

                  <div className="safetyrow">
                    {canShare && <button className="outline" onClick={() => setSharing(summary)}><Icon name="share" size={18} /> Share trip</button>}
                    <button className="outline" onClick={() => { close(); setTimeout(() => onSafety?.(), 260); }}><Icon name="shieldcheck" size={18} /> Safety Centre</button>
                  </div>
                </>
              );
            })()}
            <button className="outline" onClick={close}>Close</button>
          </div>
        )}
      </Sheet>
      {sharing && <ShareTrip rideId={rideId} summary={sharing} onClose={() => setSharing(null)} />}
    </>
  );
}
