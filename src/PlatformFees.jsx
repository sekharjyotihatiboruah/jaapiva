import BackButton from "./BackButton.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Icon } from "./lib/ui.jsx";
import { openNativeCheckout, requestFeeCheckout, useNativeCheckoutBrowser } from "./lib/feeCheckout.js";

const rupees = (paise = 0) => `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
const dateText = (d) => d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
const roles = [
  { key: "host", label: "Host", icon: "motorcycle" },
  { key: "dost", label: "Traveller", icon: "user" },
];

export function FeePauseNotice({ role, balance, onOpen }) {
  return <div className="fee-pause" role="status">
    <div className="fee-pause-icon"><Icon name="shield" size={23} /></div>
    <div className="fee-pause-copy"><strong>{role === "host" ? "New ride posting paused" : "New ride requests paused"}</strong>
      <p>Your {role === "host" ? "Host" : "Traveller"} platform fee balance is {rupees(balance)}. Other features and existing trips remain available.</p>
      <button className="fee-inline-link" onClick={onOpen}>Review and settle fees <span aria-hidden="true">→</span></button>
    </div>
  </div>;
}

function AccountCard({ role, balance, threshold, fee, blocked, onPay }) {
  const percent = Math.min(100, Math.max(0, (balance / Math.max(1, threshold)) * 100));
  return <div className={`fee-role-card fee-role-${role.key}${blocked ? " fee-role-due" : ""}`}>
    <div className="fee-role-head">
      <span className="fee-role-icon" aria-hidden="true"><Icon name={role.icon} size={20} /></span>
      <strong>{role.label}</strong>
    </div>
    <div className="fee-role-amount">{rupees(Math.max(0, balance))}</div>
    <div className="fee-progress" role="progressbar" aria-label={`${role.label} outstanding fees`} aria-valuenow={balance} aria-valuemin={0} aria-valuemax={threshold}>
      <span style={{ width: `${percent}%` }} /></div>
    <div className="fee-role-meta"><span>{rupees(fee)} / accepted seat</span><span>{rupees(threshold)} limit</span></div>
    <p className="fee-role-status">{blocked ? "New actions paused until dues are cleared" : balance >= 100 ? "Active · Settle anytime" : balance > 0 ? "Razorpay minimum is ₹1.00" : balance < 0 ? `${rupees(-balance)} fee credit` : "All clear · No dues"}</p>
    <button type="button" className="fee-pay-button" disabled={balance < 100} onClick={() => onPay(role.key)}>
      {balance >= 100 ? `Pay ${role.label} fees` : balance > 0 ? "Below payment minimum" : "Nothing to pay"}
    </button>
  </div>;
}

function FeePaymentPanel({ role, balance, onRefresh, onBack }) {
  const [checkout, setCheckout] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestInProgress = useRef(false);
  const returnedFromCheckout = useRef(false);

  const check = useCallback(async (action) => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await requestFeeCheckout(role, action);
      setCheckout(result);
      if (["paid", "idle", "closed"].includes(result.state)) {
        returnedFromCheckout.current = false;
        await onRefresh();
      }
    } catch (requestError) {
      setCheckout(null);
      setError(requestError.message);
    } finally {
      requestInProgress.current = false;
      setBusy(false);
    }
  }, [role, onRefresh]);

  useEffect(() => {
    function checkOnReturn() {
      if (document.visibilityState === "visible" && returnedFromCheckout.current) {
        check("status");
      }
    }
    document.addEventListener("visibilitychange", checkOnReturn);
    const statusTimer = window.setInterval(checkOnReturn, 12000);
    window.addEventListener("focus", checkOnReturn);
    return () => {
      window.clearInterval(statusTimer);
      document.removeEventListener("visibilitychange", checkOnReturn);
      window.removeEventListener("focus", checkOnReturn);
    };
  }, [check]);

  async function openOnAndroid() {
    returnedFromCheckout.current = true;
    setError("");
    try {
      await openNativeCheckout(checkout.url);
    } catch (openError) {
      setError(openError.message || "Could not open your browser.");
    }
  }

  const ready = checkout?.state === "ready";
  const settled = balance <= 0 && !ready;
  return <section className="fee-pay-panel" aria-label="Settle platform fees">
    <BackButton onClick={onBack}>Back to balances</BackButton>
    <div className="fee-pay-total">
      <span>{role === "host" ? "Host" : "Traveller"} platform fees</span>
      <strong>{rupees(Math.max(0, ready ? checkout.amount : balance))}</strong>
    </div>
    {ready ? <>
      {useNativeCheckoutBrowser
        ? <button type="button" className="primary" onClick={openOnAndroid} disabled={busy}>Open Razorpay checkout</button>
        : <a className="fee-payment-link" href={checkout.url} target="_blank" rel="noopener noreferrer"
            onClick={() => { returnedFromCheckout.current = true; }}>Open Razorpay checkout ↗</a>}
      <p className="hint">Return here after paying to see your updated balance.</p>
    </> : balance >= 100 && <button type="button" className="primary" disabled={busy} onClick={() => check("start")}>
      {busy ? "Checking…" : "Pay with Razorpay"}
    </button>}
    {(ready || checkout?.state === "pending" || error) && <button type="button" className="outline"
      disabled={busy} onClick={() => check("status")}>Check payment status</button>}
    {checkout?.state === "paid" && <p className="msg ok" role="status">Payment confirmed.</p>}
    {settled && checkout?.state === "idle" && <p className="msg ok" role="status">No fees due for this account.</p>}
    {checkout?.state === "pending" && <p className="hint" role="status">Payment is being checked. If you have already paid, check the status before retrying.</p>}
    {checkout?.state === "closed" && <p className="hint" role="status">This checkout expired or was cancelled. You can start a new one.</p>}
    {error && <p className="msg err" role="alert">{error}</p>}
  </section>;
}

export default function PlatformFees({ onClose, onUpdated }) {
  const [overview, setOverview] = useState(null);
  const [history, setHistory] = useState([]);
  const [cases, setCases] = useState([]);
  const [payments, setPayments] = useState([]);
  const [activeRole, setActiveRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [o,h,c,p] = await Promise.all([
      supabase.rpc("fee_my_overview"), supabase.rpc("fee_my_history"),
      supabase.rpc("fee_my_cases"), supabase.rpc("fee_my_payments"),
    ]);
    setLoading(false);
    if (o.error || h.error || c.error || p.error) return setError("Could not load platform fees. Make sure the new database update has been installed, then try again.");
    setOverview(o.data); setHistory(h.data || []); setCases(c.data || []); setPayments(p.data || []);
    onUpdated?.(o.data);
  }, [onUpdated]);
  useEffect(() => { load(); }, [load]);
  const due = activeRole && overview ? Number(overview[`${activeRole}_balance_paise`]) : 0;
  const threshold = overview?.threshold_paise || 1000;
  return <div className="fee-center">
    <style>{`
      .sheet[aria-label="My Wallet"] {
        --bg: #0e1812;
        --card: #172c21;
        --ink: #edf5ee;
        --mute: #b9cdbf;
        --line: #3a5543;
        --soft: #213b2c;
        --tea: #a4dbb5;
        --gold: #e3a72f;
        --btn: var(--gold);
        --on: #14231a;
        --accent: #f0c677;
        --red: #ffaaa0;
        --shadow: 0 8px 20px #08120c40;
        color: var(--ink);
        background: radial-gradient(ellipse at 50% 0%, #1f4a31 0%, transparent 68%),
          linear-gradient(180deg, #13281b, var(--bg));
        border-top: 1px solid #e3a72f66;
      }
      .sheet[aria-label="My Wallet"] .sheet-body {
        background: transparent;
      }
      .fee-center .fee-center-heading {
        position: relative;
        isolation: isolate;
        display: grid;
        justify-items: center;
        align-items: center;
        gap: 11px;
        overflow: hidden;
        padding: 22px 54px 19px;
        border: 1px solid #e3a72f4d;
        border-radius: 20px;
        background: radial-gradient(ellipse at 50% 0%, #2f8a575c, transparent 74%),
          linear-gradient(145deg, #1f4a31, #0f3b2a);
        text-align: center;
        box-shadow: 0 10px 24px #173f3029;
      }
      .fee-center .fee-center-heading::before {
        content: "";
        position: absolute;
        z-index: -1;
        inset: 0;
        background: repeating-radial-gradient(ellipse at 50% -155%, transparent 0 22px,
          #e3a72f35 23px, transparent 24px 40px);
        pointer-events: none;
      }
      .fee-center .fee-heading-art {
        display: grid;
        place-items: center;
        width: 52px;
        height: 52px;
        border: 1px solid #f7d790;
        border-radius: 17px;
        background: linear-gradient(145deg, #ffedbc, var(--gold, #e3a72f));
        color: #382708;
        box-shadow: inset 0 1px 0 #fff7dc, 0 4px 0 #9b6b28, 0 9px 20px #09191280;
      }
      .fee-center .fee-center-heading h2 {
        margin: 0;
        color: #fff5dc;
        font-size: clamp(1.65rem, 7vw, 2.15rem);
        letter-spacing: -.035em;
      }
      .fee-center .fee-center-heading .fee-refresh {
        position: absolute;
        top: 12px;
        right: 12px;
        border-color: #fff2cb42;
        background: #ffffff14;
        color: #fff2cb;
      }
      .fee-center .fee-total-card {
        border: 1px solid #e3a72f4d;
        background: linear-gradient(125deg, var(--card) 44%, var(--soft));
        color: var(--ink);
        box-shadow: var(--shadow);
      }
      .fee-center .fee-total-card::after {
        border-color: #e3a72f20;
      }
      .fee-center .fee-total-card .fee-eyebrow,
      .fee-center .fee-total-card p {
        color: var(--mute);
      }
      .fee-center .fee-total-number {
        color: var(--accent);
      }
      .fee-center .fee-role-card {
        box-shadow: none;
      }
      .fee-center .fee-role-host .fee-role-icon {
        background: #f8e9c9;
        color: #704617;
      }
      .fee-center .fee-role-dost .fee-role-icon {
        background: #dff0e7;
        color: #205845;
      }
      .sheet[aria-label="My Wallet"] .fee-pay-button:not(:disabled) {
        background: var(--btn);
      }
      .sheet[aria-label="My Wallet"] .fee-green {
        color: var(--tea) !important;
      }
      .fee-center .fee-role-amount,
      .fee-center .fee-total-number {
        overflow-wrap: anywhere;
      }
      @media (max-width: 360px) {
        .fee-center .fee-roles {
          grid-template-columns: 1fr;
        }
      }
    `}</style>
    <header className="fee-center-heading">
      <span className="fee-heading-art" aria-hidden="true"><Icon name="wallet" size={29} /></span>
      <h2>My Wallet</h2>
      <button className="fee-refresh" aria-label="Refresh fees" onClick={load} disabled={loading}><Icon name="refresh" size={20}/></button></header>
    {loading && !overview && <p className="hint">Loading your balances…</p>}
    {error && <div className="fee-message"><p className="msg err" role="alert">{error}</p><button className="outline" onClick={load}>Try again</button></div>}
    {overview && <>
      {!overview.enabled && <p className="fee-beta"><Icon name="shieldcheck" size={18}/> Fee collection is not active yet. Your existing rides are unaffected.</p>}
      <section className="fee-total-card"><div className="fee-eyebrow">TOTAL OUTSTANDING</div><div className="fee-total-number">{rupees(Math.max(0, overview.host_balance_paise) + Math.max(0, overview.dost_balance_paise))}</div>
        <p>Combined Host and Traveller platform fees.</p></section>
      {activeRole ? <FeePaymentPanel key={activeRole} role={activeRole} balance={due}
        onBack={() => setActiveRole(null)} onRefresh={load}/>
        : <div className="fee-roles">{roles.map(r => <AccountCard key={r.key} role={r}
          balance={overview[`${r.key}_balance_paise`] || 0}
          fee={overview[`${r.key}_fee_paise`] || 0} threshold={threshold}
          blocked={overview[`${r.key}_blocked`]} onPay={setActiveRole}/>)}</div>}
      <section className="fee-section"><h3>Payment history</h3>
        {payments.length === 0 ? <p className="hint">No platform fee payments yet.</p> : payments.map(p => <div className="fee-row" key={p.id}>
          <div><b>{p.role === "host" ? "Host" : "Traveller"} payment</b><small>{dateText(p.submitted_at)} · {p.utr?.startsWith("pay_") ? "Razorpay" : "UPI ref"} {p.utr}</small>
            {p.review_note && <small>{p.review_note}</small>}</div>
          <div className="fee-row-end"><b>{rupees(p.amount_paise)}</b><span className={`fee-status fee-${p.state}`}>{p.state === "submitted" ? "Under review" : p.state === "verified" ? "Paid" : "Rejected"}</span></div>
        </div>)}</section>
      <section className="fee-section"><h3>Recent fee activity</h3>
        {history.length === 0 ? <p className="hint">No fees recorded yet. Fees for accepted seats are recorded at ride start.</p> : history.map(item => <div className="fee-row" key={item.id}>
          <div><b>{item.role === "host" ? "Host" : "Traveller"} · {item.kind === "charge" ? `${item.seats || 1} seat${item.seats === 1 ? "" : "s"}` : item.kind === "payment" ? "Payment received" : "Fee correction"}</b>
            <small>{dateText(item.created_at)}</small></div><strong className={item.amount_paise < 0 ? "fee-green" : ""}>{item.amount_paise > 0 ? "+" : "−"}{rupees(Math.abs(item.amount_paise))}</strong>
        </div>)}</section>
      <section className="fee-section"><h3>Ride completion reviews</h3>
        <p className="hint">Older trips awaiting completion review appear here.</p>
        {cases.filter(c => c.state !== "verified" && c.state !== "voided").slice(0,8).map(c => <div className="fee-row" key={c.booking_id + c.role}>
          <div><b>{c.role === "host" ? "Host" : "Traveller"} · {c.booked_seats} seat{c.booked_seats>1?"s":""}</b><small>{c.state.replaceAll("_", " ")}</small></div><span className="fee-status">Pending</span>
        </div>)}</section>
      <div className="fee-footnote"><Icon name="shieldcheck" size={19}/> Jaapiva never collects the Traveller-to-Host ride payment. The amounts here are only fees owed to Jaapiva.</div>
    </>}
    <BackButton onClick={onClose} />
  </div>;
}

export function BoardingPin({ bookingId }) {
  const [pin,setPin] = useState(""); const [busy,setBusy] = useState(false); const [error,setError] = useState("");
  const show = async () => { setBusy(true); setError(""); const {data,error:e} = await supabase.rpc("fee_get_boarding_pin", {p_booking:bookingId}); setBusy(false); if(e) return setError(e.message); setPin(data); };
  return <div className="fee-boarding">{pin ? <div><small>Your boarding PIN · Show to Host only when boarding</small><strong className="fee-pin">{pin}</strong></div>
    : <button type="button" className="outline" onClick={show} disabled={busy}>{busy ? "Loading PIN…" : "Show boarding PIN"}</button>}
    {error && <p className="msg err">{error}</p>}
  </div>;
}

export function HostCheckin({ bookingId }) {
  const [pin,setPin]=useState(""); const [done,setDone]=useState(false); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function check(e) {e.preventDefault();setBusy(true);setError("");
    const {data,error:e2}=await supabase.rpc("fee_checkin_booking",{p_booking:bookingId,p_pin:pin});setBusy(false);
    if(e2) return setError(e2.message);if(!data) return setError("Incorrect PIN. Ask the Traveller to check their screen.");setDone(true);}
  return <form className="fee-checkin" onSubmit={check}><label>{done ? "Boarding confirmed" : "Traveller boarding PIN"}
      {!done && <input inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} placeholder="4 digits" onChange={e=>setPin(e.target.value.replace(/\D/g,""))} required />}</label>
    {!done && <button className="outline" disabled={busy || pin.length!==4}>{busy?"Checking…":"Verify boarding"}</button>}
    {done && <span className="fee-green">✓ Checked in</span>}{error && <p className="msg err">{error}</p>}</form>;
}

export function DostConfirmCompletion({ data, onChanged }) {
  const [issue,setIssue]=useState(false); const [reason,setReason]=useState(""); const [seats,setSeats]=useState(data.booked_seats); const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  if (["verified","voided"].includes(data.state)) return <p className="hint">Platform fee review: {data.state === "verified" ? "Completed and recorded" : "No fee charged"}.</p>;
  async function answer(action) {
    setBusy(true);setError("");
    const {error:e}=await supabase.rpc("fee_respond_completion",{p_booking:data.booking_id,p_action:action,
      p_seats:action==="confirm"?Number(seats):null,p_reason:action==="issue"||Number(seats)<data.booked_seats?reason:null});
    setBusy(false);if(e) return setError(e.message);onChanged?.();
  }
  return <div className="fee-confirm">
    <strong>Did you complete this trip?</strong><p className="hint">₹2 per completed seat for each party. No fee if the journey didn't happen.</p>
    {!issue ? <div className="btns"><button className="primary" onClick={()=>answer("confirm")} disabled={busy}>Yes, {data.booked_seats} seat{data.booked_seats>1?"s":""}</button>
      <button className="outline" onClick={()=>setIssue(true)}>Report an issue</button></div> : <div className="fee-report">
      <label>How many seats travelled?<select value={seats} onChange={e=>setSeats(Number(e.target.value))}>
        {Array.from({length:data.booked_seats+1},(_,i)=><option key={i} value={i}>{i}</option>)}</select></label>
      <label>Tell us what happened<textarea rows={2} maxLength={600} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Describe why this trip or seat count is incorrect" /></label>
      <div className="btns"><button className="primary" onClick={()=>answer("issue")} disabled={busy || reason.trim().length<8}>Submit for review</button>
        <BackButton onClick={()=>setIssue(false)} /></div>
    </div>}
    {error && <p className="msg err" role="alert">{error}</p>}
    {data.pin_verified && <p className="hint">Your boarding PIN was verified. If you don't respond, completion may be finalized after the 48-hour review window. You can report an issue before then.</p>}
  </div>;
}
