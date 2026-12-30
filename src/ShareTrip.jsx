import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { FEATURES } from "./lib/config.js";
import Sheet from "./Sheet.jsx";
import { Icon } from "./lib/ui.jsx";
import { TrustedContacts, useContacts } from "./Safety.jsx";

const webOrigin = Capacitor.isNativePlatform()
  ? import.meta.env.VITE_PUBLIC_WEB_URL?.replace(/\/+$/, "")
  : window.location.origin;
const link = (token) => `${webOrigin}/t/${token}`;
const left = (ts) => {
  const m = Math.max(0, Math.round((new Date(ts) - Date.now()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min left` : `${m} min left`;
};

// Private, time-limited, revocable trip links for trusted contacts. `summary` describes the trip for the message.
export default function ShareTrip({ rideId, summary, onClose }) {
  const confirm = useConfirm();
  const { contacts, reload: reloadContacts } = useContacts();
  const [hours, setHours] = useState(12);
  const [shares, setShares] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const loadShares = useCallback(async () => {
    const { data } = await supabase.from("trip_shares").select("id, contact_id, token, expires_at, revoked_at")
      .eq("ride_id", rideId).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    setShares(data ?? []);
  }, [rideId]);
  useEffect(() => { loadShares(); }, [loadShares]);

  const message = (token) =>
    `${summary.who} is travelling with Jaapiva.\n${summary.from} → ${summary.to}, ${summary.when}\nHost: ${summary.host}${summary.vehicle ? `\nVehicle: ${summary.vehicle}` : ""}\nFollow the trip (private link, stops by itself): ${link(token)}`;

  async function create(contact) {
    if (!webOrigin?.startsWith("https://") && Capacitor.isNativePlatform()) {
      return setError("Trip links will be available when the Jaapiva web app is online.");
    }
    setBusy(contact?.id ?? "other"); setError(""); setNote("");
    const { data: token, error } = await supabase.rpc("create_trip_share", { p_ride: rideId, p_contact: contact?.id ?? null, p_hours: Number(hours) });
    setBusy("");
    if (error) return setError(error.message);
    loadShares();
    if (contact) {
      window.open(`https://wa.me/${contact.phone}?text=${encodeURIComponent(message(token))}`, "_blank", "noopener");
    } else if (navigator.share) {
      navigator.share({ title: "Jaapiva trip", text: message(token) }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(message(token)).catch(() => {});
      setNote("Link copied. Paste it into a message.");
    }
  }

  async function stop(s) {
    const ok = await confirm({
      title: "Stop sharing this trip?", danger: true, confirmLabel: "Stop sharing", cancelLabel: "Keep sharing",
      message: "The link will stop working straight away. Anyone who opens it will see that it has ended.",
    });
    if (!ok) return;
    const { error } = await supabase.rpc("revoke_trip_share", { p_share: s.id });
    if (error) return setError(error.message);
    loadShares();
  }

  const nameOf = (id) => contacts?.find((c) => c.id === id)?.name ?? "Anyone with the link";

  return (
    <Sheet tall label="Share trip" onClose={onClose}>
      {(close) => (
        <div className="details">
          <h2>Share this trip</h2>
          <p className="hint">Your trusted contacts see the host, the vehicle, the route and the time. No phone numbers are included.</p>
          {!FEATURES.gps && <p className="hint lock"><Icon name="alert" size={15} /> Live location is not available yet. The link shows trip details and status, not where the vehicle is.</p>}

          <label>Link works for
            <select value={hours} onChange={(e) => setHours(e.target.value)}>
              {[[6, "6 hours"], [12, "12 hours"], [24, "24 hours"], [48, "2 days"]].map(([h, t]) => <option key={h} value={h}>{t}</option>)}
            </select>
          </label>

          <h3>Send to a trusted contact</h3>
          {contacts?.map((c) => (
            <div className="crow" key={c.id}>
              <span className="cavatar" aria-hidden="true"><Icon name="user" size={20} /></span>
              <div className="who"><strong>{c.name}</strong><span className="sub">+{c.phone}</span></div>
              <button className="primary sm" disabled={!!busy} onClick={() => create(c)}>{busy === c.id ? "…" : "WhatsApp"}</button>
            </div>
          ))}
          <TrustedContacts onChange={reloadContacts} />
          <button className="outline" disabled={!!busy} onClick={() => create(null)}><Icon name="share" size={18} /> Share link another way</button>
          {error && <p className="msg err" role="alert">{error}</p>}
          {note && <p className="msg ok" role="status">{note}</p>}

          {shares.length > 0 && (
            <>
              <h3>Active links</h3>
              {shares.map((s) => (
                <div className="crow" key={s.id}>
                  <div className="who"><strong>{nameOf(s.contact_id)}</strong><span className="sub">{left(s.expires_at)}</span></div>
                  <button className="link danger" onClick={() => stop(s)}>Stop sharing</button>
                </div>
              ))}
            </>
          )}
          <button className="outline" onClick={close}>Done</button>
        </div>
      )}
    </Sheet>
  );
}
