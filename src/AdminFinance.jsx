import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Icon } from "./lib/ui.jsx";

const r = v => `₹${(Number(v || 0)/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const paise = v => Math.round(Number(v || 0)*100);

export default function AdminFinance() {
  const [overview,setOverview]=useState(null),[payments,setPayments]=useState([]),[cases,setCases]=useState([]);
  const [host,setHost]=useState("2"),[dost,setDost]=useState("2"),[threshold,setThreshold]=useState("10");
  const [enabled,setEnabled]=useState(false);
  const [section,setSection]=useState("payments");
  const [balanceSearch,setBalanceSearch]=useState("");
  const [balances,setBalances]=useState([]);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[info,setInfo]=useState("");
  const [reasons,setReasons]=useState({}),[seatCounts,setSeatCounts]=useState({});
  const [creditUser,setCreditUser]=useState(""),[creditRole,setCreditRole]=useState("host"),[creditAmount,setCreditAmount]=useState("");
  const [creditReason,setCreditReason]=useState("");
  const load=useCallback(async()=>{
    const [o,p,c]=await Promise.all([supabase.rpc("fee_admin_overview"),supabase.rpc("fee_admin_payments"),supabase.rpc("fee_admin_cases")]);
    if(o.error||p.error||c.error){setError(o.error?.message||p.error?.message||c.error?.message||"Finance data unavailable");return;}
    setOverview(o.data);setPayments(p.data||[]);setCases(c.data||[]);
    setHost(String(o.data.host_fee_paise/100));setDost(String(o.data.dost_fee_paise/100));
    setThreshold(String(o.data.threshold_paise/100));setEnabled(o.data.enabled);
    setError("");
  },[]);
  useEffect(()=>{load();},[load]);
  const loadBalances=useCallback(async (query='')=>{
    const {data,error:e}=await supabase.rpc("fee_admin_balances",{p_search:query.trim()});
    if(e){setError(e.message);return;}setBalances(data||[]);
  },[]);
  useEffect(()=>{if(section==='accounts')loadBalances(balanceSearch);},[section,loadBalances]);
  async function execute(fn,args,success){setBusy(true);setError("");setInfo("");const {error:e}=await supabase.rpc(fn,args);setBusy(false);
    if(e)return setError(e.message);setInfo(success);await load();}
  async function savePolicy(e){e.preventDefault();if(enabled && !window.confirm("Enable real platform fees and restrict new ride actions at the outstanding balance threshold? Confirm compliance and finalizer have been tested."))return;
    execute("fee_admin_set_policy",{p_enabled:enabled,p_host_paise:paise(host),p_dost_paise:paise(dost),p_threshold_paise:paise(threshold)},"Fee policy saved. Existing bookings keep their snapshotted rates.");}
  async function reviewPayment(p,approved){const note=reasons[`payment_${p.id}`]?.trim()||"";
    if(note.length<8)return setError("Enter a bank verification or rejection note (8+ characters).");
    if(approved && !window.confirm(`Have you personally verified ${r(p.amount_paise)} was credited to Jaapiva's business account for UTR ${p.utr}?`))return;
    execute("fee_admin_review_payment",{p_payment:p.id,p_approved:approved,p_note:note},approved?"Bank credit marked verified.":"Reference rejected.");}
  async function resolveCase(c,n){const reason=reasons[`case_${c.booking_id}`]?.trim()||"";
    if(reason.length<8)return setError("Enter an evidence-based review note (8+ characters).");
    if(!window.confirm(`Resolve as ${n} completed seat(s)? This creates final fees on BOTH accounts.`))return;
    execute("fee_admin_resolve_case",{p_booking:c.booking_id,p_seats:n,p_reason:reason},"Completion case resolved.");}
  async function applyCredit(e){e.preventDefault();if(!window.confirm("Credit will reduce outstanding fees. Confirm this adjustment?"))return;
    execute("fee_admin_credit",{p_user:creditUser.trim(),p_role:creditRole,p_amount_paise:paise(creditAmount),p_reason:creditReason.trim()},"Fee credit recorded with an audit entry.");}
  if(!overview)return <div className="fee-admin"><h2>Platform Revenue</h2>{error?<p className="msg err">{error}</p>:<p className="hint">Loading Finance Centre…</p>}<button className="outline" onClick={load}>Retry</button></div>;
  return <section className="fee-admin">
    <div className="fee-admin-top"><div><div className="fee-eyebrow">JAAPIVA · ADMIN FINANCE</div><h2>Platform Revenue</h2></div>
      <button className="outline" disabled={busy} onClick={load}><Icon name="refresh" size={18}/> Refresh</button></div>
    <div className="fee-admin-kpis">
      <div><small>Fees recorded</small><strong>{r(overview.charged_paise)}</strong></div>
      <div><small>Payments recorded</small><strong>{r(overview.collected_paise)}</strong></div>
      <div><small>Outstanding net*</small><strong>{r(Math.max(0,overview.charged_paise-overview.collected_paise-overview.credits_paise))}</strong></div>
      <div><small>Reviews needed</small><strong>{overview.pending_payments + overview.pending_cases}</strong></div>
    </div>
    <p className="hint">*Gross ledger estimate across accounts; excludes pending confirmation cases. Captured Razorpay payments and reviewed UPI payments are included.</p>
    <div className="chips fee-admin-tabs" role="tablist" aria-label="Finance sections">
      {[['payments','Fee payments'],['cases','Ride reviews'],['accounts','Accounts'],['policy','Fee policy'],['credit','Adjustments']].map(([k,v])=><button key={k}
        role="tab" aria-selected={section===k} className={section===k?'on':''} onClick={()=>{setSection(k);setError("");setInfo("");}}>{v}</button>)}
    </div>
    {error&&<p className="msg err" role="alert">{error}</p>}{info&&<p className="msg ok" role="status">{info}</p>}
    {section==='payments'&&<div className="fee-section"><h3>Payment history and review</h3>
      <p className="hint">Razorpay payments are recorded after capture. Check the bank statement before approving a previously submitted UPI reference.</p>
      {payments.length===0&&<div className="empty">No fee payments yet.</div>}
      {payments.map(p=><div className="fee-admin-item" key={p.id}>
        <div className="fee-admin-item-top"><strong>{p.display_name} · {p.role === "host" ? "Host" : "Traveller"}</strong><span className={`fee-status fee-${p.state}`}>{p.state}</span></div>
        <div className="fee-admin-big">{r(p.amount_paise)}</div><p className="hint">{p.utr?.startsWith("pay_") ? "Razorpay" : "UPI ref"} {p.utr} · {new Date(p.submitted_at).toLocaleString('en-IN')}</p>
        {p.state==='submitted'&&<><label>Verification note<input placeholder="Bank credit checked, date and amount" value={reasons[`payment_${p.id}`]||''}
          onChange={e=>setReasons(x=>({...x,[`payment_${p.id}`]:e.target.value}))}/></label>
          <div className="btns"><button className="primary" disabled={busy} onClick={()=>reviewPayment(p,true)}>Verify received</button>
          <button className="outline" disabled={busy} onClick={()=>reviewPayment(p,false)}>Reject</button></div></>}
      </div>)}
    </div>}
    {section==='cases'&&<div className="fee-section"><h3>Completion evidence & disputes</h3>
      <p className="hint">Only confirm completed seats supported by evidence. PIN check-in is evidence of boarding, not proof of the entire journey.</p>
      {cases.length===0&&<div className="empty">No completion cases need review.</div>}
      {cases.map(c=><div className="fee-admin-item" key={c.booking_id}>
        <div className="fee-admin-item-top"><strong>{c.host_name} → {c.dost_name}</strong><span className="fee-status">{c.state.replaceAll('_',' ')}</span></div>
        <p className="hint">Reserved: {c.booked_seats} seat(s) · PIN check-in: {c.pin_verified?'Yes':'No'} · Review after {new Date(c.review_after).toLocaleString('en-IN')}</p>
        {c.dispute_reason&&<p className="fee-dispute-reason">Traveller: {c.dispute_reason}</p>}
        <label>Seats supported by evidence<select value={seatCounts[c.booking_id]??c.reported_seats??c.booked_seats} onChange={e=>setSeatCounts(x=>({...x,[c.booking_id]:Number(e.target.value)}))}>
          {Array.from({length:c.booked_seats+1},(_,i)=><option key={i} value={i}>{i} completed</option>)}</select></label>
        <label>Resolution note<input placeholder="Evidence, explanation, or no-show verification" value={reasons[`case_${c.booking_id}`]||''}
          onChange={e=>setReasons(x=>({...x,[`case_${c.booking_id}`]:e.target.value}))}/></label>
        <button className="primary" disabled={busy} onClick={()=>resolveCase(c,Number(seatCounts[c.booking_id]??c.reported_seats??c.booked_seats))}>Resolve completion</button>
      </div>)}
    </div>}
    {section==='accounts'&&<div className="fee-section"><h3>Host & Traveller accounts</h3>
      <form className="fee-account-search" onSubmit={e=>{e.preventDefault();loadBalances(balanceSearch);}}>
        <input value={balanceSearch} onChange={e=>setBalanceSearch(e.target.value)} placeholder="Search user name or UUID" aria-label="Search finance accounts"/>
        <button className="outline">Search</button>
      </form>
      {balances.length===0&&<p className="hint">No matching accounts.</p>}
      {balances.map(a=><div key={a.user_id} className="fee-admin-item">
        <div className="fee-admin-item-top"><strong>{a.display_name}</strong>
        <button className="link" onClick={()=>{setCreditUser(a.user_id);setSection('credit');}}>Credit</button></div>
        <small className="hint" style={{overflowWrap:'anywhere'}}>{a.user_id}</small>
        <div className="fee-account-dues"><span>Host <b>{r(a.host_balance_paise)}</b></span>
          <span>Traveller <b>{r(a.dost_balance_paise)}</b></span></div>
      </div>)}
    </div>}
    {section==='policy'&&<div className="fee-section"><h3>Fee policy</h3>
      <div className="fee-policy-status">{overview.enabled?'Active · new eligible bookings are billable':'Inactive · safe testing mode'}</div>
      <form className="fee-admin-form" onSubmit={savePolicy}>
        <label>Host fee (₹ per accepted seat)<input type="number" min="0" max="10" step="0.01" value={host} onChange={e=>setHost(e.target.value)} required/></label>
        <label>Traveller fee (₹ per accepted seat)<input type="number" min="0" max="10" step="0.01" value={dost} onChange={e=>setDost(e.target.value)} required/></label>
        <label>Restriction threshold (₹ per role)<input type="number" min="2" max="1000" step="0.01" value={threshold} onChange={e=>setThreshold(e.target.value)} required/></label>
        <label className="fee-toggle"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/><span>Activate platform fees and new-action limits</span></label>
        <p className="hint">Changes apply to new booking snapshots only. Do not enable until completed-seat review, bank reconciliation and scheduled finalizer are tested and applicable compliance requirements are met.</p>
        <button className="primary" disabled={busy}>Save fee policy</button>
      </form>
    </div>}
    {section==='credit'&&<div className="fee-section"><h3>Correct an outstanding fee</h3>
      <p className="hint">Use for verified errors or justified waivers only. Every adjustment is logged.</p>
      <form className="fee-admin-form" onSubmit={applyCredit}>
        <label>User UUID<input value={creditUser} onChange={e=>setCreditUser(e.target.value)} placeholder="Copy from Users panel" required /></label>
        <label>Role<select value={creditRole} onChange={e=>setCreditRole(e.target.value)}><option value="host">Host</option><option value="dost">Traveller</option></select></label>
        <label>Credit amount (₹)<input type="number" min="0.01" step="0.01" value={creditAmount} onChange={e=>setCreditAmount(e.target.value)} required /></label>
        <label>Reason<input value={creditReason} onChange={e=>setCreditReason(e.target.value)} placeholder="Why is this charge being corrected?" required minLength={8}/></label>
        <button className="primary" disabled={busy}>Apply audited credit</button>
      </form>
    </div>}
  </section>;
}
