import { useState } from "react";
import { playSound } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { Avatar } from "./lib/ui.jsx";
import Contact, { canContact } from "./Contact.jsx";
import Report from "./Report.jsx";

// Label for a ride as the host sees it.
export function rideState(r) {
  if (r.status === "cancelled") return "Cancelled";
  if (r.status === "completed") return "Completed";
  if (r.status === "started") return "Ongoing";
  if (new Date(r.departs_at) < new Date()) return "Past";
  return r.status === "full" ? "Full" : "Open";
}

// Runs a database function and reports success. Errors from the database are already written in plain words.
export function useAct(onChanged) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(fn, args) {
    setBusy(true); setError("");
    const { error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error) { setError(error.message); return false; }
    if (actionSounds[fn]) playSound(actionSounds[fn]);
    onChanged?.();
    return true;
  }
  return { act, error, busy };
}

const actionSounds = { accept_booking: "request_accepted", start_ride: "ride_started", finish_ride: "ride_finished" };

const seatsText = (n) => `${n} seat${n > 1 ? "s" : ""}`;

export function RequestRow({ b, person, nm, onChanged }) {
  const confirm = useConfirm();
  const { act, error, busy } = useAct(onChanged);
  const name = person?.display_name ?? "Neighbour";
  async function reject() {
    const ok = await confirm({
      title: "Reject this request?", danger: true, icon: "✋", confirmLabel: "Reject request", cancelLabel: "Keep request",
      message: `${name} will be told their request was declined. This cannot be undone.`,
    });
    if (ok) act("reject_booking", { p_booking: b.id });
  }
  return (
    <div className="req">
      <span className="who"><Avatar name={name} url={person?.avatar_url} size={34} /><strong>{name}</strong></span> wants {seatsText(b.seats_requested)}
      <div className="hint">{nm(b.pickup_place_id)} → {nm(b.drop_place_id)}{b.message && ` · “${b.message}”`}</div>
      <div className="btns">
        <button className="primary" disabled={busy} onClick={() => act("accept_booking", { p_booking: b.id })}>Accept Request</button>
        <button className="btn-reject" disabled={busy} onClick={reject}>Reject Request</button>
      </div>
      {error && <p className="msg err" role="alert">{error}</p>}
      <Report bookingId={b.id} reportedId={b.passenger_id} />
    </div>
  );
}

export function AcceptedRow({ b, person, nm, rideStatus }) {
  const name = person?.display_name ?? "Neighbour";
  return (
    <div className="req ok">
      <span className="who"><Avatar name={name} url={person?.avatar_url} size={34} /><strong>{name}</strong></span> · {seatsText(b.seats_requested)} · {nm(b.pickup_place_id)} → {nm(b.drop_place_id)}
      {canContact(b.status, rideStatus) && <Contact bookingId={b.id} />}
      <Report bookingId={b.id} reportedId={b.passenger_id} />
    </div>
  );
}

// Start, finish or cancel: the three things a host can do to a ride. Each one asks first.
export function RideActions({ ride, accepted, onChanged }) {
  const confirm = useConfirm();
  const { act, error, busy } = useAct(onChanged);
  const soonEnough = new Date(ride.departs_at).getTime() - Date.now() <= 3 * 3600e3;
  const open = ride.status === "open" || ride.status === "full";

  async function start() {
    const ok = await confirm({
      title: "Start this ride?", icon: "🚗", confirmLabel: "Start ride",
      message: "Your Dosts will be told the ride has started. Requests that are still waiting will be closed.",
    });
    if (ok) act("start_ride", { p_ride: ride.id });
  }
  async function finish() {
    const ok = await confirm({
      title: "Are you sure you want to finish this ride?", icon: "🏁", confirmLabel: "Finish ride",
      message: "The journey will be marked as completed and your Dosts will be told. It stays in My rides.",
    });
    if (ok) act("finish_ride", { p_ride: ride.id });
  }
  async function cancel() {
    const ok = await confirm({
      title: "Cancel this ride?", danger: true, confirmLabel: "Confirm cancellation", cancelLabel: "Keep ride",
      message: "Everyone with a request on it will be told it is cancelled, and it will disappear from search. This cannot be undone.",
    });
    if (ok) act("cancel_ride", { p_ride: ride.id });
  }

  return (
    <div className="ractions">
      {open && accepted > 0 && (soonEnough
        ? <button className="primary" disabled={busy} onClick={start}>Start ride</button>
        : <p className="hint">You can start this ride up to 3 hours before it leaves.</p>)}
      {open && accepted === 0 && <p className="hint">Accept a Dost to be able to start this ride.</p>}
      {ride.status === "started" && <button className="primary" disabled={busy} onClick={finish}>Finish Ride</button>}
      {open && <button className="link danger" disabled={busy} onClick={cancel}>Cancel ride</button>}
      {error && <p className="msg err" role="alert">{error}</p>}
    </div>
  );
}

export function CancelRequest({ b, onChanged }) {
  const confirm = useConfirm();
  const { act, error, busy } = useAct(onChanged);
  async function cancel() {
    const ok = await confirm({
      title: "Cancel your request?", danger: true, confirmLabel: "Cancel request", cancelLabel: "Keep request",
      message: b.status === "accepted"
        ? "The Host has already accepted you. Cancelling gives your seat back to other Dosts and the Host will see the change."
        : "The Host will no longer see your request.",
    });
    if (ok) act("cancel_booking", { p_booking: b.id });
  }
  return (
    <>
      <button className="link danger" disabled={busy} onClick={cancel}>Cancel request</button>
      {error && <p className="msg err" role="alert">{error}</p>}
    </>
  );
}
