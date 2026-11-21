import { useState } from "react";
import { Avatar, Icon, Skeleton } from "./lib/ui.jsx";
import { ago, fmtWhen } from "./lib/format.js";

const TYPES = {
  request_received: { icon: "🙋", title: (d) => `${d.actor_name ?? "A neighbour"} wants to join your ride`, sub: (d) => `${d.seats} seat${d.seats > 1 ? "s" : ""} requested` },
  request_accepted: { icon: "✅", title: () => "Your ride request was accepted", sub: (d) => `${d.actor_name ?? "The host"} accepted your request` },
  request_rejected: { icon: "✖️", title: () => "Your ride request was declined", sub: (d) => `${d.actor_name ?? "The host"} could not take you this time` },
  ride_started:     { icon: "🚗", title: () => "Your ride has started", sub: (d) => `With ${d.actor_name ?? "your host"}` },
  ride_completed:   { icon: "🏁", title: () => "Your journey is complete", sub: (d) => `Thanks for riding with ${d.actor_name ?? "your host"}` },
  ride_cancelled:   { icon: "⚠️", title: () => "A ride was cancelled", sub: (d) => `${d.actor_name ?? "The host"} cancelled this ride` },
};
const LIVE = { pending: "Pending", accepted: "Accepted", rejected: "Rejected", cancelled: "Cancelled" };

// The status chip shows the real, current status of the request, not what it was when the notification was made.
function statusOf(n) {
  const live = n.bookings?.status;
  if (n.type === "request_received" || n.type === "request_accepted") return [LIVE[live] ?? "Accepted", live ?? "accepted"];
  return { request_rejected: ["Declined", "rejected"], ride_started: ["Ongoing", "ongoing"], ride_completed: ["Completed", "completed"], ride_cancelled: ["Cancelled", "cancelled"] }[n.type];
}

export function NotificationCard({ n, popup, onAccept, onReject, onView, onDismiss }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = TYPES[n.type], d = n.data ?? {};
  const [label, cls] = statusOf(n);
  const waiting = n.type === "request_received" && n.bookings?.status === "pending";

  async function run(fn) {
    setBusy(true); setErr("");
    const e = await fn(n);
    setBusy(false);
    if (e) setErr(e);
  }

  return (
    <article className={`ncard${n.read_at ? "" : " unread"}${popup ? " popup" : ""}`}>
      {popup && <button className="nclose" aria-label="Dismiss" onClick={onDismiss}>✕</button>}
      <div className="nhead">
        <Avatar name={d.actor_name} url={d.actor_avatar} size={46} />
        <div className="nmain">
          <strong>{t.title(d)}</strong>
          <span className="sub">{t.sub(d)}</span>
        </div>
        {!n.read_at && !popup && <i className="udot" aria-label="Unread" />}
      </div>
      <div className="nroute"><span>{d.pickup}</span><b aria-hidden="true">→</b><span>{d.drop}</span></div>
      <div className="nmeta">
        <span>{fmtWhen(d.departs_at)}</span>
        <span className={`pill st-${cls}`}>{label}</span>
        <span className="sub">{ago(n.created_at)}</span>
      </div>
      {waiting ? (
        <div className="btns">
          <button className="primary" disabled={busy} onClick={() => run(onAccept)}>Accept Request</button>
          <button className="btn-reject" disabled={busy} onClick={() => run(onReject)}>Reject Request</button>
        </div>
      ) : n.ride_id ? (
        <div className="btns"><button className="primary" onClick={() => onView(n)}>View Ride</button></div>
      ) : null}
      {err && <p className="msg err" role="alert">{err}</p>}
    </article>
  );
}

export function Bell({ unread, onClick }) {
  return (
    <button className="bellbtn" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={onClick}>
      <Icon name="bell" size={24} />
      {unread > 0 && <span className="bellcount">{unread > 9 ? "9+" : unread}</span>}
    </button>
  );
}

export function NotificationCenter({ notif, onAccept, onReject, onView }) {
  const { items, loaded, error, unread, reload, markRead } = notif;
  return (
    <div>
      <div className="sectionhead">
        <h2>Notifications</h2>
        <button className="link" disabled={!unread} onClick={() => markRead(null)}>Mark all as read</button>
      </div>
      {!loaded && <Skeleton n={2} />}
      {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={reload}>Try again</button></>}
      {loaded && !error && items.length === 0 && (
        <div className="empty"><div className="big">🔔</div>You're all caught up.<br />Ride requests and updates will appear here.</div>
      )}
      {items.map((n) => (
        <NotificationCard key={n.id} n={n} onAccept={onAccept} onReject={onReject} onView={onView} />
      ))}
    </div>
  );
}
