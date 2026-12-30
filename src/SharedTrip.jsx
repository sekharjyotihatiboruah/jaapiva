import RideRoute from "./RideRoute.jsx";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { fmtWhen } from "./lib/format.js";
import { Icon, VEHICLE_ICON, Wordmark } from "./lib/ui.jsx";

const STATUS = {
  open: ["Scheduled", "scheduled", "Not started yet"],
  full: ["Scheduled", "scheduled", "Not started yet"],
  started: ["On the way", "ongoing", "The ride has started"],
  completed: ["Completed", "done", "The ride has finished"],
  cancelled: ["Cancelled", "cancelled", "This ride was cancelled"],
};

// The page a trusted contact opens from a shared link. No sign-in. It shows only what the database function returns.
export default function SharedTrip({ token }) {
  const [trip, setTrip] = useState(undefined);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_shared_trip", { p_token: token });
      if (!live) return;
      if (error) return setError(true);
      setError(false); setTrip(data);
    };
    load();
    const t = setInterval(load, 30000);
    return () => { live = false; clearInterval(t); };
  }, [token]);

  const s = trip?.active ? STATUS[trip.status] ?? STATUS.open : null;
  const v = trip?.vehicle ?? {};

  return (
    <main className="shell shared">
      <header className="topbar"><div className="brand"><Wordmark /></div></header>
      {trip === undefined && !error && <div className="skel" />}
      {error && <div className="card"><p className="msg err" role="alert">Could not load this trip. Check your connection and try again.</p></div>}

      {trip && !trip.active && (
        <div className="card center ended">
          <div className="big" aria-hidden="true">🔒</div>
          <h2>This link is no longer active</h2>
          <p className="hint">It was turned off, it has expired, or the address is wrong. Ask the person who sent it to share the trip again.</p>
        </div>
      )}

      {trip?.active && (
        <>
          <div className="card sharedhead">
            <span className={`pill st-${s[1] === "scheduled" ? "pending" : s[1] === "done" ? "completed" : s[1]}`}>{s[0]}</span>
            <h2>{trip.sharer} shared a trip with you</h2>
            <p className="hint">{s[2]}. The link stops by itself {new Date(trip.expires_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.</p>
          </div>

          <div className="card">
            <div className="nroute big"><RideRoute names={[trip.from, trip.to]} /></div>
            <dl className="facts">
              <div><dt>Departure</dt><dd>{fmtWhen(trip.departs_at)}</dd></div>
              <div><dt>Host</dt><dd>{trip.host}{trip.role === "host" ? " (sharing)" : ""}</dd></div>
              <div><dt>Vehicle</dt><dd>{VEHICLE_ICON[v.type]} {[v.colour, v.model].filter(Boolean).join(" ") || v.type}{v.verified ? " · verified" : ""}</dd></div>
              {v.reg && <div><dt>Number plate</dt><dd className="plate">{v.reg}</dd></div>}
            </dl>
          </div>
        </>
      )}

      <div className="sos small" role="region" aria-label="Emergency">
        <span className="sos-icon" aria-hidden="true"><Icon name="alert" size={22} /></span>
        <p>Worried about this trip? Call <strong>112</strong>, India's emergency number.</p>
        <a className="sosbtn" href="tel:112" aria-label="Call 112"><Icon name="phone" size={18} /> 112</a>
      </div>
      <p className="hint center">Shared with Jaapiva. This page updates by itself.</p>
    </main>
  );
}
