import BackButton from "./BackButton.jsx";
import { ReportButton } from "./RideButtons.jsx";
import { useState } from "react";
import { supabase } from "./lib/supabase.js";

const REASONS = {
  no_show: "Did not show up",
  unsafe: "Unsafe driving or behaviour",
  harassment: "Harassment",
  fraud: "Fraud or fake details",
  other: "Something else",
};

export default function Report({ bookingId, reportedId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("no_show");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function send(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await supabase.rpc("create_report", {
      p_reported: reportedId, p_booking: bookingId, p_reason: reason, p_details: details,
    });
    setBusy(false);
    if (error) return setError(error.message);
    setDone(true); setOpen(false);
  }

  if (done) return <p className="hint">Report sent. Thank you for keeping the road safe.</p>;
  if (!open) return <ReportButton onClick={() => setOpen(true)} />;
  return (
    <form className="reqbox" onSubmit={send}>
      <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
        {Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <input value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} placeholder="What happened? (optional)" />
      {error && <p className="msg err" role="alert">{error}</p>}
      <div className="btns">
        <BackButton onClick={() => setOpen(false)} />
        <button className="primary" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
      </div>
    </form>
  );
}
