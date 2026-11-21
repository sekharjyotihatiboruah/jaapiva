import { rideStopName } from "./lib/rideLocations.js";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { fmtWhen } from "./lib/format.js";
import Contact, { canContact } from "./Contact.jsx";
import Report from "./Report.jsx";
import { Avatar, Skeleton } from "./lib/ui.jsx";
import { CancelRequest } from "./RideParts.jsx";
import { StatusTabs, TabEmpty, tripBucket, useStatusTabs } from "./lib/buckets.jsx";

const LABEL = { pending: "Waiting for Host", accepted: "Accepted", rejected: "Declined", cancelled: "Cancelled" };

// What the rider should see for one trip: the request status, unless the ride itself has moved on.
function tripState(t) {
  const rs = t.rides?.status;
  if (rs === "cancelled" && t.status !== "rejected") return ["Ride cancelled", "cancelled"];
  if (t.status === "accepted" && rs === "started") return ["Ongoing", "ongoing"];
  if (t.status === "accepted" && rs === "completed") return ["Completed", "completed"];
  return [LABEL[t.status], t.status];
}

export default function MyTrips({ uid, places, refreshKey, onOpenRide, onChanged }) {
  const [trips, setTrips] = useState(null);
  const [drivers, setDrivers] = useState({});
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase.from("bookings")
      .select("id, ride_id, status, seats_requested, pickup_place_id, drop_place_id, created_at, rides(departs_at, status, driver_id, origin_place_id, destination_place_id, origin_label, destination_label)")
      .eq("passenger_id", uid).order("created_at", { ascending: false });
    if (error) return setError("Could not load your trips.");
    const ids = [...new Set(data.map((t) => t.rides?.driver_id).filter(Boolean))];
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
      setDrivers(Object.fromEntries((ps ?? []).map((p) => [p.id, p])));
    }
    setTrips(data);
  }
  useEffect(() => { load(); }, [uid, refreshKey]);
  const changed = () => { load(); onChanged?.(); };

  const nm = (id) => places.find((p) => p.id === id)?.name ?? "?";
  const { tab, select, counts, shown } = useStatusTabs("lr_trips_tab", trips, tripBucket, (t) => t.rides?.departs_at ?? t.created_at);

  return (
    <div>
      {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={() => { setError(""); load(); }}>Try again</button></>}
      {trips === null && !error && <Skeleton />}
      {trips && trips.length === 0 && <div className="empty"><div className="big">🎟️</div>No trips yet.<br />Find a ride and ask for a seat.</div>}
      {trips && trips.length > 0 && <StatusTabs counts={counts} tab={tab} onSelect={select} />}
      {trips && trips.length > 0 && shown.length === 0 && <TabEmpty tab={tab} kind="trips" />}
      {trips && shown.map(({ it: t, b }) => {
        const [label, cls] = tripState(t);
        const rs = t.rides?.status;
        const live = (t.status === "pending" || t.status === "accepted") && (rs === "open" || rs === "full");
        const driver = drivers[t.rides?.driver_id];
        return (
          <article className={`ride b-${b}`} key={t.id}>
            <div className="top"><strong>{t.rides ? fmtWhen(t.rides.departs_at) : ""}</strong>
              <span className={`badge ${cls}`}>{label}</span></div>
            <div className="route">{rideStopName(t.rides, t.pickup_place_id, nm)} → {rideStopName(t.rides, t.drop_place_id, nm)}</div>
            <p className="hint rtop"><Avatar name={driver?.display_name} url={driver?.avatar_url} size={30} /> Host: {driver?.display_name ?? "Neighbour"} · {t.seats_requested} seat{t.seats_requested > 1 ? "s" : ""}</p>
            {canContact(t.status, rs) && <Contact bookingId={t.id} />}
            {t.rides && <Report bookingId={t.id} reportedId={t.rides.driver_id} />}
            {live && <CancelRequest b={t} onChanged={changed} />}
            {t.ride_id && <button className="link" onClick={() => onOpenRide?.(t.ride_id)}>View ride details</button>}
          </article>
        );
      })}
    </div>
  );
}
