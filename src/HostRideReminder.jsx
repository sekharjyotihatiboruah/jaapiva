import RideRoute from "./RideRoute.jsx";
import { Icon } from "./lib/ui.jsx";
import { fmtWhen } from "./lib/format.js";
import { rideStopName } from "./lib/rideLocations.js";

export default function HostRideReminder({ ride, clock, places, busy, onAction, onView }) {
  const ongoing = ride.status === "started";
  const canStart = Date.parse(ride.departs_at) - clock <= 3 * 3600000;
  const accepted = (ride.bookings || []).filter(b => b.status === "accepted");
  const name = id => places.find(p => p.id === id)?.name || "Location";
  const origin = rideStopName(ride, ride.origin_place_id, name, "origin");
  const destination = rideStopName(ride, ride.destination_place_id, name, "destination");
  return <section className="host-reminder" aria-label={ongoing ? "Ongoing ride" : "Confirmed ride"}>
    <div className="host-reminder-copy">
      <div className="host-reminder-status"><Icon name={ongoing ? "car" : "check"} size={16} /> {ongoing ? "Ride in progress" : "Ride confirmed"}</div>
      <button type="button" className="host-reminder-route" onClick={onView}><RideRoute compact names={[origin, destination]} /></button>
      <small>{ongoing ? "Finish when you arrive" : `${accepted.length} Traveller${accepted.length === 1 ? "" : "s"} · ${fmtWhen(ride.departs_at)}`}</small>
      {!ongoing && !canStart && <small>Start available 3 hours before departure.</small>}
    </div>
    <button type="button" className="host-reminder-action" disabled={busy || (!ongoing && !canStart)} onClick={onAction}>{busy ? "Please wait…" : ongoing ? "Finish ride" : "Verify PIN to start"}</button>
  </section>;
}
