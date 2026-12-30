import BackButton from "./BackButton.jsx";
import { useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Avatar, Icon } from "./lib/ui.jsx";
import { SUPPORT } from "./lib/supportConfig.js";

export default function HelpCentre({ onRules, onClose }) {
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  async function requestCall() {
    setState("sending"); setError("");
    const { error } = await supabase.rpc("request_support_call");
    if (error) {
      setState("idle"); setError(error.message);
    } else setState("sent");
  }
  return <section className="support-centre">
    <div className="support-hero"><span className="support-symbol"><Icon name="headset" size={28} /></span><div><div className="support-kicker">JAAPIVA SUPPORT</div><h2>Help Centre</h2><p>How can we help you?</p></div></div>
    <div className="card support-card">
      <div className="support-person"><Avatar name={SUPPORT.name} url={SUPPORT.photoUrl} size={58} /><div><h3>{SUPPORT.name}</h3><p className="hint">{SUPPORT.role}</p>{SUPPORT.hours && <p className="hint">{SUPPORT.hours}</p>}</div></div>
      <button type="button" className="support-action" onClick={requestCall} disabled={state !== "idle"}>
        <Icon name="phone" /> {state === "sent" ? "Call requested" : state === "sending" ? "Sending…" : "Request call"}
      </button>
      <p className="hint" role="status">{state === "sent" ? "Your request has reached the support team." : "Ask support to call your registered number."}</p>
      {error && <p role="alert" className="msg err">{error}</p>}
    </div>
    {onRules && <button className="listrow card support-rules" onClick={onRules}>How Jaapiva works <Icon name="chevron" size={18} /></button>}
    <p className="hint">For an emergency, contact 112. Jaapiva support is not an emergency service.</p>
    <BackButton onClick={onClose} />
  </section>;
}
