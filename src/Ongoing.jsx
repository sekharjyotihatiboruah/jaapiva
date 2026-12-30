import RideRoute from "./RideRoute.jsx";
import { RideDetailsButton } from "./RideButtons.jsx";
import { Hero, RouteTrack } from "./lib/ui.jsx";
import { fmtTime } from "./lib/format.js";

// Replaces the "Where are you heading today?" banner while a ride is started and not yet finished.
export default function OngoingHero({ ride, onView, onFinish, busy }) {
  const host = ride.role === "host";
  const sub = host
    ? `${ride.party} Traveller${ride.party === 1 ? "" : "s"} on board · started ${fmtTime(ride.started_at)}`
    : `With ${ride.other_name ?? "your host"} · started ${fmtTime(ride.started_at)}`;
  return (
    <Hero className="ongoing" title={<RideRoute names={[ride.pickup_name, ride.drop_name]} />} text={sub}
      before={<span className="live"><i /> Ride in progress</span>}>
      <RouteTrack />
      <div className="oactions">
        <RideDetailsButton onClick={onView} />
        {host && <button className="btn-finish" disabled={busy} onClick={onFinish}>Finish Ride</button>}
      </div>
    </Hero>
  );
}
