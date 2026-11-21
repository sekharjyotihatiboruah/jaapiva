import { useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Icon } from "./lib/ui.jsx";

export function canContact(bookingStatus, rideStatus) {
  return bookingStatus === "accepted" && ["open", "full", "started"].includes(rideStatus);
}
export default function Contact({ bookingId }) {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");

  async function show() {
    setBusy(true);
    setError("");
    const { data, error } = await supabase.rpc("get_contact", { p_booking: bookingId });
    setBusy(false);
    if (error) return setError(error.message);
    setInfo(data?.[0] ?? {});
  }

  if (!info) return (
    <>
      <button className="link contact-action" disabled={busy} onClick={show}>
        <Icon name="phone" size={18} /> {busy ? "Loading…" : "Contact"}
      </button>
      {error && <p className="msg err" role="alert">{error}</p>}
    </>
  );
  const phone = (info.contact_phone || "").replace(/\D/g, "");
  if (!phone) return <p className="hint">No phone number on file for {info.contact_name}.</p>;
  return (
    <div className="contact">
      <strong>{info.contact_name}</strong> · +{phone}
      <div className="btns">
        <a href={`tel:+${phone}`}>Call</a>
        <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div>
    </div>
  );
}
