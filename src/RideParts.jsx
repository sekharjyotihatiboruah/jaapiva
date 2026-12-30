import RideRoute from "./RideRoute.jsx";
import { CancelRideButton, RideDetailsButton } from "./RideButtons.jsx";
import { useState } from "react";
import { playSound } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { Avatar } from "./lib/ui.jsx";
import Contact, { canContact } from "./Contact.jsx";
import Report from "./Report.jsx";
import { HostCheckin } from "./PlatformFees.jsx";

// Label for a ride as the host sees it.
export function rideState(r) {
  if (r.status === "cancelled") return "Cancelled";
  if (r.status === "completed") return "Completed";
  if (r.status === "started") return "Ongoing";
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

function TravellerProfileButton({ person, passengerId, onOpenProfile }) {
  const name = person?.display_name ?? "Neighbour";
  return (
    <button type="button" className="avbtn traveller-profile-button" aria-label={`View ${name}'s profile`}
      onClick={() => onOpenProfile(passengerId)}>
      <Avatar name={name} url={person?.avatar_url} size={34} /><strong>{name}</strong>
    </button>
  );
}

export function RequestRow({ b, person, nm, onChanged, onOpenProfile }) {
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
      <TravellerProfileButton person={person} passengerId={b.passenger_id} onOpenProfile={onOpenProfile} /> wants {seatsText(b.seats_requested)}
      <RideRoute compact names={[nm(b.pickup_place_id, "origin"), nm(b.drop_place_id, "destination")]} />
      {b.message && <div className="hint">“{b.message}”</div>}
      <div className="btns">
        <button className="primary" disabled={busy} onClick={() => act("accept_booking", { p_booking: b.id })}>Accept Request</button>
        <button className="btn-reject" disabled={busy} onClick={reject}>Reject Request</button>
      </div>
      {error && <p className="msg err" role="alert">{error}</p>}
      <Report bookingId={b.id} reportedId={b.passenger_id} />
    </div>
  );
}

export function AcceptedRow({ b, person, nm, rideStatus, onOpenProfile, feeEnabled = false }) {
  return (
    <div className="req ok">
      <TravellerProfileButton person={person} passengerId={b.passenger_id} onOpenProfile={onOpenProfile} /> · {seatsText(b.seats_requested)}
      <RideRoute compact names={[nm(b.pickup_place_id, "origin"), nm(b.drop_place_id, "destination")]} />
      {canContact(b.status, rideStatus) && <Contact bookingId={b.id} host peer={person?.display_name || "Traveller"} />}
      {feeEnabled && rideStatus === "started" && <HostCheckin bookingId={b.id} />}
      <Report bookingId={b.id} reportedId={b.passenger_id} />
    </div>
  );
}

// Start, finish or cancel: the three things a host can do to a ride. Each one asks first.
export function RideActions({ ride, accepted, people, onChanged, onOpenRide }) {
  const confirm = useConfirm();
  const { act, error, busy } = useAct(onChanged);
  const soonEnough = new Date(ride.departs_at).getTime() - Date.now() <= 3 * 3600e3;
  const open = ride.status === "open" || ride.status === "full";

  const [pins, setPins] = useState({});
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  async function start(event) {
    event.preventDefault();
    setStarting(true);
    setStartError("");
    try {
      const { data, error } = await supabase.rpc("start_ride_with_pins", {
        p_ride: ride.id, p_pins: Object.fromEntries(accepted.map(b => [b.id, pins[b.id]])),
      });
      if (error || data !== "started") {
        setStartError(error?.message || data || "Could not start the ride.");
        return;
      }
      setPins({});
      playSound("ride_started");
      onChanged?.();
    } finally { setStarting(false); }
  }
  async function finish() {
    const ok = await confirm({
      title: "Are you sure you want to finish this ride?", icon: "🏁", confirmLabel: "Finish ride",
      message: "The journey will be marked as completed and your Travellers will be told. It stays in My rides.",
    });
    if (ok) act("finish_ride", { p_ride: ride.id });
  }
  async function cancel() {
    const ok = await confirm({
      title: "Cancel this ride?", danger: true, confirmLabel: "Confirm cancellation", cancelLabel: "Keep ride",
      message: "Travellers who requested a seat will be notified, and the ride will be removed from search. Cancellation is permanent.",
    });
    if (ok) act("cancel_ride", { p_ride: ride.id });
  }

  return (
    <div className="ractions">
      {open && <p className="hint">This ride will be cancelled automatically if it hasn’t started one hour after departure time.</p>}
      {open && accepted.length > 0 && (soonEnough
        ? <form className="card" onSubmit={start}>
            {accepted.map((b, index) => <label key={b.id}>
              {people[b.passenger_id]?.display_name || ("Traveller " + (index + 1))} · Boarding PIN
              <input type="text" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required
                placeholder="4 digits" value={pins[b.id] || ""} autoComplete="off"
                onChange={e => setPins({ ...pins, [b.id]: e.target.value.replace(/[^0-9]/g, "") })} />
            </label>)}
            <button className="primary" disabled={starting || busy}>{starting ? "Verifying…" : "Verify PIN & start ride"}</button>
            {startError && <p className="msg err" role="alert">{startError}</p>}
          </form>
        : <p className="hint">You can start this ride up to 3 hours before it leaves.</p>)}
      {open && accepted.length === 0 && <p className="hint">Accept a Traveller to be able to start this ride.</p>}
      {ride.status === "started" && <button className="primary" disabled={busy} onClick={finish}>Finish Ride</button>}
      {(open || onOpenRide) && (
        <div className="ride-card-controls">
          {open && <CancelRideButton disabled={busy} onClick={cancel} />}
          {onOpenRide && <RideDetailsButton onClick={() => onOpenRide(ride.id)} />}
        </div>
      )}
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
        ? "The Host has already accepted you. Cancelling gives your seat back to other Travellers and the Host will see the change."
        : "The Host will no longer see your request.",
    });
    if (ok) act("cancel_booking", { p_booking: b.id });
  }
  return (
    <>
      <CancelRideButton disabled={busy} onClick={cancel}>Cancel request</CancelRideButton>
      {error && <p className="msg err" role="alert">{error}</p>}
    </>
  );
}
