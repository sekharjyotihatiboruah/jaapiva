import RideRoute from "./RideRoute.jsx";
import { useConfirm } from "./lib/confirm.jsx";
import { RideDetailsButton } from "./RideButtons.jsx";
import DeviceNotifications from "./DeviceNotifications.jsx";
import { useState } from "react";
import { Avatar, Icon, Skeleton } from "./lib/ui.jsx";
import { ago, fmtWhen } from "./lib/format.js";

const TYPES = {
  support_callback: { title: d => (d.actor_name || "A user") + " requested a call", sub: d => "Callback number: " + d.phone },
  request_received: { icon: "🙋", title: (d) => `${d.actor_name ?? "A neighbour"} wants to join your ride`, sub: (d) => `${d.seats} seat${d.seats > 1 ? "s" : ""} requested` },
  request_accepted: { icon: "✅", title: () => "Your ride request was accepted", sub: (d) => `${d.actor_name ?? "The host"} accepted your request` },
  request_rejected: { icon: "✖️", title: () => "Your ride request was declined", sub: (d) => `${d.actor_name ?? "The host"} could not take you this time` },
  ride_started:     { icon: "🚗", title: () => "Your ride has started", sub: (d) => `With ${d.actor_name ?? "your host"}` },
  ride_completed:   { icon: "🏁", title: () => "Your journey is complete", sub: (d) => `Thanks for riding with ${d.actor_name ?? "your host"}` },
  ride_cancelled:   { icon: "⚠️", title: () => "A ride was cancelled", sub: (d) => `${d.actor_name ?? "The host"} cancelled this ride` },
  fee_review_reminder: { icon: "⏳", title: () => "Please confirm your completed trip", sub: () => "Open My Trips to confirm or report a problem" },
};
const LIVE = { pending: "Pending", accepted: "Accepted", rejected: "Rejected", cancelled: "Cancelled" };

// The status chip shows the real, current status of the request, not what it was when the notification was made.
function statusOf(n) {
  const live = n.bookings?.status;
  if (n.type === "request_received" || n.type === "request_accepted") return [LIVE[live] ?? "Accepted", live ?? "accepted"];
  return { request_rejected: ["Declined", "rejected"], ride_started: ["Ongoing", "ongoing"], ride_completed: ["Completed", "completed"], ride_cancelled: ["Cancelled", "cancelled"], fee_review_reminder: ["Review", "pending"] }[n.type];
}

export function NotificationCard({ n, popup, onAccept, onReject, onView, onDismiss }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = TYPES[n.type] || { title: () => "Jaapiva update", sub: () => "Open Jaapiva for details" }, d = n.data ?? {};
  const [label, cls] = statusOf(n) || ["Update", "pending"];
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
      {n.ride_id && (d.pickup || d.drop) && <div className="nroute"><RideRoute compact names={[d.pickup, d.drop]} /></div>}
      <div className="nmeta">
        {d.departs_at && <span>{fmtWhen(d.departs_at)}</span>}
        <span className={`pill st-${cls}`}>{label}</span>
        <span className="sub">{ago(n.created_at)}</span>
      </div>
      {waiting ? (
        <div className="btns">
          <button className="primary" disabled={busy} onClick={() => run(onAccept)}>Accept Request</button>
          <button className="btn-reject" disabled={busy} onClick={() => run(onReject)}>Reject Request</button>
        </div>
      ) : n.ride_id ? (
        <div className="ride-notice-action">
          <RideDetailsButton onClick={() => onView(n)}>
            {n.type === "fee_review_reminder" ? "Review trip" : "View ride details"}
          </RideDetailsButton>
        </div>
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
  const { items, loaded, error, unread, reload, markRead, clearAll, clearing } = notif;
  const confirm = useConfirm();
  const [clearError, setClearError] = useState("");

  async function handleClear() {
    if (clearing || !items.length) return;
    const through = items[0].created_at;
    const ok = await confirm({
      title: "Clear all notifications?",
      message: "This clears your notification history on all devices. Your rides and pending requests will stay unchanged.",
      confirmLabel: "Clear all",
      danger: true,
    });
    if (!ok) return;
    setClearError("");
    try {
      await clearAll(through);
    } catch {
      setClearError("Could not clear notifications. Please try again.");
    }
  }

  return (
    <div>
      <div className="sectionhead" style={{ flexWrap: "wrap", gap: "0 12px" }}>
        <h2>Notifications</h2>
        {loaded && !error && (items.length > 0 || clearing) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0 18px" }}>
            <button type="button" className="link" style={{ minHeight: 44 }}
              disabled={!unread || clearing} onClick={() => markRead(null)}>Mark all as read</button>
            <button type="button" className="link danger" style={{ minHeight: 44 }}
              disabled={clearing} onClick={handleClear}>{clearing ? "Clearing…" : "Clear all"}</button>
          </div>
        )}
      </div>
      {clearError && items.length > 0 && <p className="msg err" role="alert">{clearError}</p>}
      <DeviceNotifications />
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
