import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { signedDocUrl } from "./lib/docs.js";
import { ID_TYPES } from "./lib/verify.js";
import { VChip } from "./Verification.jsx";
import { Avatar, Stars, VEHICLE_ICON } from "./lib/ui.jsx";
import { VEHICLES } from "./lib/format.js";

const FILTERS = [["open", "To review"], ["verified", "Verified"], ["rejected", "Rejected"], ["all", "All"]];
const when = (ts) => new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// A private document, opened through a short-lived link.
function Doc({ path, label }) {
  const [url, setUrl] = useState(undefined);
  useEffect(() => { signedDocUrl(path).then(setUrl); }, [path]);
  const pdf = path.endsWith(".pdf");
  return (
    <div className="doc">
      <span className="lbl">{label}</span>
      {url === undefined && <div className="skel sm" />}
      {url === null && <p className="msg err">Could not open this file.</p>}
      {url && (pdf
        ? <a className="link" href={url} target="_blank" rel="noopener noreferrer">Open the PDF</a>
        : <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label} full size`}><img src={url} alt={label} /></a>)}
    </div>
  );
}

// The four things an admin can do to an application. Reasons are written into the dialog and kept with the record.
function Decisions({ status, subject, onDecide, approvalMessage }) {
  const confirm = useConfirm();
  async function pick(decision) {
    let reason = null;
    if (decision === "verified") {
      if (!(await confirm({ title: `Approve ${subject}?`, icon: "✅", confirmLabel: "Approve", message: approvalMessage ?? "The person will see the new status in their Verification Centre." }))) return;
    } else if (decision === "resubmission_required" || decision === "rejected") {
      reason = await confirm({
        title: decision === "rejected" ? `Reject ${subject}?` : `Ask ${subject} to send again?`, danger: decision === "rejected",
        icon: decision === "rejected" ? "✖️" : "🔁", confirmLabel: decision === "rejected" ? "Reject" : "Request resubmission",
        message: "The reason is shown to the person, so keep it clear and kind.", ask: { label: "Reason", placeholder: "e.g. The document is blurry", min: 3 },
      });
      if (!reason) return;
    }
    onDecide(decision, reason);
  }
  return (
    <div className="admin-actions">
      {status === "pending" && <button onClick={() => pick("under_review")}>Start review</button>}
      {status !== "verified" && <button className="primary sm" onClick={() => pick("verified")}>Approve</button>}
      {status !== "resubmission_required" && <button onClick={() => pick("resubmission_required")}>Ask to resubmit</button>}
      {status !== "rejected" && <button className="btn-reject" onClick={() => pick("rejected")}>Reject</button>}
    </div>
  );
}

function useQueue(fn) {
  const [filter, setFilter] = useState("open");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  async function load(f = filter) {
    setError("");
    const { data, error } = await supabase.rpc(fn, { p_status: f });
    if (error) return setError(error.message);
    setRows(data);
  }
  useEffect(() => { load(filter); }, [filter]);
  return { filter, setFilter, rows, error, setError, load };
}

function Filters({ filter, setFilter }) {
  return (
    <div className="chips">
      {FILTERS.map(([k, v]) => <button key={k} aria-pressed={filter === k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{v}</button>)}
    </div>
  );
}

export function IdentityAdmin() {
  const q = useQueue("admin_list_identity_with_photos");
  async function decide(row, decision, reason) {
    const { error } = await supabase.rpc("admin_review_identity", { p_user: row.user_id, p_decision: decision, p_reason: reason });
    if (error) q.setError(error.message);
    q.load();
  }
  return (
    <div>
      <Filters filter={q.filter} setFilter={q.setFilter} />
      {q.error && <p className="msg err" role="alert">{q.error}</p>}
      {q.rows === null && !q.error && <p className="hint">Loading…</p>}
      {q.rows?.length === 0 && <div className="empty">No identity applications here.</div>}
      {q.rows?.map((r) => (
        <article className="ride" key={r.user_id}>
          <div className="rtop"><Avatar name={r.display_name} url={r.avatar_url} size={40} />
            <div className="who"><strong>{r.display_name}</strong><span className="sub">Name on ID: {r.full_name} · {ID_TYPES[r.id_type]}</span></div>
            <VChip status={r.status} /></div>
          <p className="hint">Submitted {when(r.submitted_at)}</p>
          {r.reason && <div className="reasonbox"><strong>Reason given</strong><span>{r.reason}</span></div>}
          <div className="docs">
            <Doc key={r.id_path} path={r.id_path} label="ID" />
            {r.selfie_path && <Doc key={r.selfie_path} path={r.selfie_path} label="Selfie" />}
            {r.full_body_path && <Doc key={r.full_body_path} path={r.full_body_path} label="Full-body photo" />}
          </div>
          <Decisions status={r.status} subject={r.display_name} approvalMessage={[
            r.id_type === "aadhaar" && "Verify the digitally signed Aadhaar Secure QR code and confirm it matches the document.",
            r.full_body_path && "Confirm the selfie and full-body photo clearly show the person on the ID.",
          ].filter(Boolean).join(" ") || undefined} onDecide={(d, why) => decide(r, d, why)} />
        </article>
      ))}
    </div>
  );
}

export function VehiclesAdmin() {
  const q = useQueue("admin_list_vehicles");
  async function decide(row, decision, reason) {
    const { error } = await supabase.rpc("admin_review_vehicle", { p_vehicle: row.id, p_decision: decision, p_reason: reason });
    if (error) return q.setError(error.message);
    q.load();
  }
  return (
    <div>
      <Filters filter={q.filter} setFilter={q.setFilter} />
      {q.error && <p className="msg err" role="alert">{q.error}</p>}
      {q.rows === null && !q.error && <p className="hint">Loading…</p>}
      {q.rows?.length === 0 && <div className="empty">No vehicles here.</div>}
      {q.rows?.map((r) => (
        <article className="ride" key={r.id}>
          <div className="rtop"><span className="vicon" aria-hidden="true">{VEHICLE_ICON[r.type]}</span>
            <div className="who"><strong>{r.model} · {r.colour}</strong><span className="sub">{VEHICLES[r.type]} · {r.reg_number}</span></div>
            <VChip status={r.status} /></div>
          <p className="hint">Owner: {r.owner_name}{r.owner_identity_verified ? " (ID verified)" : " (ID not verified yet)"} · submitted {when(r.submitted_at)}</p>
          {r.reason && <div className="reasonbox"><strong>Reason given</strong><span>{r.reason}</span></div>}
          <div className="docs">
            {r.front_photo_path && <Doc key={`front-${r.front_photo_path}`} path={r.front_photo_path} label="Front photo" />}
            {r.rear_photo_path && <Doc key={`rear-${r.rear_photo_path}`} path={r.rear_photo_path} label="Rear photo" />}
            {r.driving_licence_path && <Doc key={`licence-${r.driving_licence_path}`} path={r.driving_licence_path} label="Driving License" />}
            {r.rc_path && <Doc key={`rc-${r.rc_path}`} path={r.rc_path} label="RC" />}
          </div>
          <Decisions status={r.status} subject={`${r.model} (${r.reg_number})`} onDecide={(d, why) => decide(r, d, why)} />
        </article>
      ))}
    </div>
  );
}

export function ReviewsAdmin() {
  const confirm = useConfirm();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    const { data, error } = await supabase.rpc("admin_list_reviews", { p_limit: 50 });
    if (error) return setError(error.message);
    setRows(data);
  }
  useEffect(() => { load(); }, []);

  async function setStatus(r, status) {
    if (status === "hidden" && !(await confirm({
      title: "Hide this review?", danger: true, confirmLabel: "Hide review", message: "It disappears from the profile and no longer counts towards the rating. You can restore it later.",
    }))) return;
    const { error } = await supabase.rpc("admin_set_review_status", { p_review: r.id, p_status: status });
    if (error) setError(error.message);
    load();
  }

  return (
    <div>
      <p className="hint">The 50 newest reviews. Hide one if it is abusive, fake or breaks the rules.</p>
      {error && <p className="msg err" role="alert">{error}</p>}
      {rows === null && !error && <p className="hint">Loading…</p>}
      {rows?.length === 0 && <div className="empty">No reviews yet.</div>}
      {rows?.map((r) => (
        <article className="ride" key={r.id}>
          <div className="top"><Stars value={r.rating} /><span className={`badge ${r.status === "hidden" ? "cancelled" : "open"}`}>{r.status}</span></div>
          <p><strong>{r.reviewer_name}</strong> about <strong>{r.reviewee_name}</strong></p>
          {r.comment && <p className="quote">“{r.comment}”</p>}
          <p className="hint">{when(r.created_at)}</p>
          <div className="btns">
            {r.status === "visible" ? <button className="btn-reject" onClick={() => setStatus(r, "hidden")}>Hide review</button>
              : <button onClick={() => setStatus(r, "visible")}>Restore review</button>}
          </div>
        </article>
      ))}
    </div>
  );
}
