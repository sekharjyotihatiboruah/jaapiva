import { useDeadlineRefresh } from "./lib/rideDeadline.js";
import RideRoute from "./RideRoute.jsx";
import { RideDetailsButton } from "./RideButtons.jsx";
import { rideStopName } from "./lib/rideLocations.js";
import { BoardingPin, DostConfirmCompletion } from "./PlatformFees.jsx";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { fmtWhen } from "./lib/format.js";
import Contact, { canContact } from "./Contact.jsx";
import Report from "./Report.jsx";
import { Avatar, Skeleton } from "./lib/ui.jsx";
import { CancelRequest } from "./RideParts.jsx";
import "./MyTrips.css";
const filters = ["Pending","Accepted","Ongoing","Past","Cancelled"];
function group(t) {
  if (["cancelled","rejected"].includes(t.status) || t.rides?.status==="cancelled") return "Cancelled";
  if (!t.rides || t.rides.status==="completed") return "Past";
  if (t.rides.status==="started") return t.status==="accepted" ? "Ongoing":"Past";
  return t.status==="accepted" ? "Accepted":"Pending";
}
function Progress({status}) {
  const step=["pending","accepted","ongoing","completed"].indexOf(status);
  return step<0?null:<ol className="jt-progress" aria-label="Trip progress">
    {["Requested","Accepted","Started","Completed"].map((text,i)=>
      <li key={text} className={i<=step?"reached":""} aria-current={i===step?"step":undefined}>
        <i aria-hidden="true">{i<=step?"✓":""}</i>{text}
      </li>)}
  </ol>;
}

const LABEL = { pending: "Waiting for Host", accepted: "Accepted", rejected: "Declined", cancelled: "Cancelled" };

// What the rider should see for one trip: the request status, unless the ride itself has moved on.
function tripState(t) {
  const rs = t.rides?.status;
  if (rs === "cancelled" && t.status !== "rejected") return ["Ride cancelled", "cancelled"];
  if (t.status === "accepted" && rs === "started") return ["Ongoing", "ongoing"];
  if (t.status === "accepted" && rs === "completed") return ["Completed", "completed"];
  return [LABEL[t.status], t.status];
}

export default function MyTrips({ uid, places, refreshKey, onOpenRide, onChanged, feeEnabled = false }) {
  const [trips, setTrips] = useState(null);
  const [drivers, setDrivers] = useState({});
  const [feeCases, setFeeCases] = useState({});
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase.from("bookings")
      .select("id, ride_id, status, seats_requested, pickup_place_id, drop_place_id, created_at, rides(boarding_verified_at_start, auto_cancelled_at, departs_at, status, driver_id, origin_place_id, destination_place_id, origin_label, destination_label)")
      .eq("passenger_id", uid).order("created_at", { ascending: false });
    if (error) return setError("Could not load your trips.");
    const ids = [...new Set(data.map((t) => t.rides?.driver_id).filter(Boolean))];
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id, display_name, avatar_url, identity_verified").in("id", ids);
      setDrivers(Object.fromEntries((ps ?? []).map((p) => [p.id, p])));
    }
    setTrips(data);
    const { data: completionCases } = await supabase.rpc("fee_my_cases");
    if(completionCases) setFeeCases(Object.fromEntries(completionCases.filter(c=>c.role==="dost").map(c=>[c.booking_id,c])));
  }
  useEffect(() => { load(); }, [uid, refreshKey]);
  useDeadlineRefresh(trips?.map(t => t.rides), load);
  const changed = () => { load(); onChanged?.(); };

  const nm = (id) => places.find((p) => p.id === id)?.name ?? "?";
  const [picked,select]=useState(null);
  const counts=Object.fromEntries(filters.map(f=>[f,(trips||[]).filter(t=>group(t)===f).length]));
  const tab=picked || ["Ongoing","Accepted","Pending","Past","Cancelled"].find(f=>counts[f]) || "Pending";
  const order=["Past","Cancelled"].includes(tab)?-1:1;
  const shown=(trips||[]).filter(t=>group(t)===tab).sort((a,b)=>order*(Date.parse(a.rides?.departs_at||a.created_at)-Date.parse(b.rides?.departs_at||b.created_at)));
  return (
    <div className="jt">
      {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={() => { setError(""); load(); }}>Try again</button></>}
      {trips === null && !error && <Skeleton />}
      {trips && trips.length === 0 && <div className="empty"><div className="big">🎟️</div>No trips yet.<br />Find a ride and ask for a seat.</div>}
      {trips?.length>0 && <div className="jt-tabs" role="group" aria-label="Trip status">
        {filters.map(f=><button key={f} aria-pressed={tab===f} onClick={()=>select(f)}>{f} <b>{counts[f]}</b></button>)}
      </div>}
      {trips?.length>0 && !shown.length && <div className="empty">No {tab.toLowerCase()} trips.</div>}
      {shown.map(t => {
        const [label, cls] = tripState(t);
        const rs = t.rides?.status;
        const live = (t.status === "pending" || t.status === "accepted") && (rs === "open" || rs === "full");
        const driver = drivers[t.rides?.driver_id];
        return (
          <article className="ride jt-card" key={t.id}>
            <div className="top"><strong>{t.rides ? fmtWhen(t.rides.departs_at) : ""}</strong>
              <span className={`badge ${cls}`}>{tab==="Past"&&cls!=="completed"?"Not taken":label}</span></div>
            <RideRoute names={[rideStopName(t.rides, t.pickup_place_id, nm, "origin"), rideStopName(t.rides, t.drop_place_id, nm, "destination")]} />
            <Progress status={tab==="Past"&&cls!=="completed"?"expired":cls}/>
            {t.rides?.auto_cancelled_at && <p className="hint">Automatically cancelled because the ride didn’t start within one hour of departure.</p>}
            <div className="jt-host">
              <Avatar name={driver?.display_name} url={driver?.avatar_url} size={40}/>
              <div><small>Host</small><strong>{driver?.display_name || "Neighbour"}{driver?.identity_verified &&
                <svg width="17" height="17" viewBox="0 0 24 24" role="img" aria-label="ID verified"><circle cx="12" cy="12" r="11" fill="#137f52"/><path d="m6.8 12 3.4 3.4 7-7" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"/></svg>}</strong></div>
              <span>{t.seats_requested} seat{t.seats_requested > 1 ? "s" : ""}</span>
            </div>
            {canContact(t.status, rs) && <Contact bookingId={t.id} peer={driver?.display_name||"Host"}/>}
            {t.status === "accepted" && (["open", "full"].includes(rs) || (feeEnabled && !t.rides.boarding_verified_at_start && rs === "started")) && <BoardingPin bookingId={t.id} />}
            {rs === "completed" && feeCases[t.id] && <DostConfirmCompletion key={t.id + feeCases[t.id].state} data={feeCases[t.id]} onChanged={changed} />}
            {t.ride_id && <RideDetailsButton onClick={()=>onOpenRide?.(t.ride_id)}/>}
            <div className="jt-links">
              {live && <CancelRequest b={t} onChanged={changed}/>}
              {t.rides && <Report bookingId={t.id} reportedId={t.rides.driver_id}/>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
