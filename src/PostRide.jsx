import { useMemo, useState } from "react";
import { playSound } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import { VEHICLES, MAX_SEATS, todayIST } from "./lib/format.js";
import { PlaceOptions, usualStops } from "./lib/places.jsx";
import { useVerification } from "./lib/verify.js";
import { Icon, Skeleton, VEHICLE_ICON } from "./lib/ui.jsx";
import { VChip } from "./Verification.jsx";

// Hosts must be verified (identity and at least one vehicle) before they can post. The database enforces it too.
function HostGate({ ver, onVerify }) {
  const idStatus = ver.identity?.status ?? "not_submitted";
  const best = ver.vehicles.find((v) => v.status === "verified") ?? ver.vehicles[0];
  return (
    <div className="card gate">
      <div className="gate-icon" aria-hidden="true"><Icon name="shieldcheck" size={30} /></div>
      <h2>Verify to start hosting</h2>
      <p className="hint">Dosts trust verified hosts. Before you can post a ride, we check your identity and the vehicle you will drive. Your documents stay private.</p>
      <ul className="checks">
        <li className={ver.identityOk ? "ok" : ""}><span className="tick" aria-hidden="true">{ver.identityOk && <Icon name="check" size={14} />}</span> Identity <VChip status={idStatus} /></li>
        <li className={ver.verifiedVehicles.length ? "ok" : ""}><span className="tick" aria-hidden="true">{ver.verifiedVehicles.length > 0 && <Icon name="check" size={14} />}</span> Vehicle <VChip status={best?.status ?? "not_submitted"} /></li>
      </ul>
      <button className="primary" onClick={onVerify}>Open Verification Centre</button>
    </div>
  );
}

function RideEndpoint({ title, place, onPlace, landmark, onLandmark, places }) {
  const [custom, setCustom] = useState(false);

  return (
    <div>
      <label>{custom ? `${title} · Searchable town or stop` : title}
        <select value={place} onChange={onPlace} required>
          <option value="">Choose…</option>
          <PlaceOptions places={places} />
        </select>
      </label>
      <button type="button" className="link" aria-expanded={custom} onClick={() => {
        if (custom) onLandmark("");
        setCustom(!custom);
      }}>{custom ? "Use preset only" : "Type a place"}</button>
      {custom && (
        <label>{title} · Village or landmark
          <input value={landmark} onChange={(e) => onLandmark(e.target.value)}
            maxLength={80} placeholder="e.g. AMCH Main Gate" required />
        </label>
      )}
    </div>
  );
}

export default function PostRide({ uid, places, corridors = [], onPosted, onVerify }) {
  const ver = useVerification(uid);
  const [origin, setOrigin] = useState("");
  const [dest, setDest] = useState("");
  const [originLabel, setOriginLabel] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [picked, setPicked] = useState(() => new Set());   // suggested stops the host ticked
  const [date, setDate] = useState(todayIST());
  const [time, setTime] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [seats, setSeats] = useState(1);
  const [fare, setFare] = useState("");
  const [notes, setNotes] = useState("");
  const [routeNote, setRouteNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const name = (id) => places.find((p) => p.id === Number(id))?.name ?? "?";
  const vehicle = ver.verifiedVehicles.find((v) => v.id === vehicleId) ?? ver.verifiedVehicles[0];
  const maxSeats = MAX_SEATS[vehicle?.type] ?? 1;

  // Towns the chosen road passes through, in driving order. Empty when no known road covers this trip.
  const suggestions = useMemo(
    () => (origin && dest && origin !== dest ? usualStops(corridors, places, Number(origin), Number(dest)) ?? [] : []),
    [origin, dest, corridors, places],
  );
  const via = suggestions.filter((id) => picked.has(id));   // always in route order

  function pickEnd(setter) {
    return (e) => { setter(e.target.value); setPicked(new Set()); };
  }
  function toggle(id) {
    setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!origin || !dest) return setError("Choose where you start and where you end.");
    if (origin === dest) return setError("Start and end must be different.");
    const departs = new Date(`${date}T${time}:00+05:30`);
    if (!time || isNaN(departs) || departs <= new Date()) return setError("Choose a departure time that is still ahead.");
    if (Number(seats) > maxSeats) return setError(`This vehicle can offer up to ${maxSeats} seat${maxSeats > 1 ? "s" : ""}.`);
    setBusy(true);
    const { error } = await supabase.rpc("create_ride_with_locations", {
      p_origin_label: originLabel.trim() || null, p_destination_label: destinationLabel.trim() || null,
      p_origin: Number(origin), p_dest: Number(dest), p_via: via, p_departs: departs.toISOString(),
      p_vehicle_id: vehicle.id, p_seats: Number(seats), p_fare: fare === "" ? null : Number(fare), p_notes: notes, p_route_note: routeNote,
    });
    setBusy(false);
    if (error) return setError(error.message || "Could not post the ride. Try again.");
    playSound("ride_posted");
    onPosted();
  }

  if (ver.loading) return <Skeleton />;
  if (ver.error) return <p className="msg err" role="alert">{ver.error} <button className="link" onClick={ver.reload}>Try again</button></p>;
  if (!ver.canHost) return <HostGate ver={ver} onVerify={onVerify} />;

  return (
    <form className="card" onSubmit={submit}>
      <div className="two">
        <RideEndpoint title="From" place={origin} onPlace={pickEnd(setOrigin)}
          landmark={originLabel} onLandmark={setOriginLabel} places={places} />
        <RideEndpoint title="To" place={dest} onPlace={pickEnd(setDest)}
          landmark={destinationLabel} onLandmark={setDestinationLabel} places={places} />
      </div>

      {suggestions.length > 0 && (
        <div className="suggest">
          <div className="lbl">Stops on your way <span className="opt">optional</span></div>
          <p className="hint">Tick the towns you will pass, so Dosts there can join you.</p>
          <div className="chips">
            {suggestions.map((id) => (
              <button type="button" key={id} aria-pressed={picked.has(id)} className={picked.has(id) ? "on" : ""} onClick={() => toggle(id)}>
                {picked.has(id) ? "✓ " : "+ "}{name(id)}
              </button>
            ))}
          </div>
          {via.length > 0 && <p className="routepreview">{[name(origin), ...via.map(name), name(dest)].join(" → ")}</p>}
        </div>
      )}

      <div className="two">
        <label>Date<input type="date" value={date} min={todayIST()} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>Leaving at<input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></label>
      </div>
      <label>Vehicle
        <select value={vehicle?.id ?? ""} onChange={(e) => { setVehicleId(e.target.value); setSeats(1); }}>
          {ver.verifiedVehicles.map((v) => <option key={v.id} value={v.id}>{VEHICLE_ICON[v.type]} {VEHICLES[v.type]} · {v.model} · {v.reg_number}</option>)}
        </select>
      </label>
      <div className="two">
        <label>Seats free
          <input type="number" min="1" max={maxSeats} value={seats} onChange={(e) => setSeats(e.target.value)} required />
        </label>
        <label>Price per seat (₹, optional)
          <input type="number" min="0" max="2000" inputMode="numeric" value={fare} onChange={(e) => setFare(e.target.value)} placeholder="Fuel share, e.g. 30" />
        </label>
      </div>

      <details className="more">
        <summary>More options</summary>
        <div className="moreinner">
          <label>Which road are you taking?
            <input value={routeNote} onChange={(e) => setRouteNote(e.target.value)} maxLength={200} placeholder="e.g. the road via the main bazaar" />
          </label>
          <label>Pickup note
            <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="e.g. near the petrol pump" />
          </label>
        </div>
      </details>

      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="primary cta" disabled={busy}>{busy ? "Posting…" : "Post my ride"}</button>
    </form>
  );
}
