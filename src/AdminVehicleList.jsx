import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { VEHICLE_ICON } from "./lib/ui.jsx";
import { VEHICLES } from "./lib/format.js";
import { VChip } from "./Verification.jsx";
import "./adminVehicles.css";

const money = new Intl.NumberFormat("en-IN", { style:"currency", currency:"INR" });
const date = value => value ? new Date(value).toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"}) : "—";

function Vehicle({ row: v }) {
  const pending = v.due_paise > 0;
  const files = [[v.front_photo,"Front photo"],[v.rear_photo,"Rear photo"],[v.licence,"Driving licence"],[v.rc,"RC"]];
  return (
    <article className="avl-item">
      <header>
        <span className="avl-icon" aria-hidden="true">{VEHICLE_ICON[v.type]}</span>
        <div><strong>{v.model}</strong><div>{VEHICLES[v.type] || v.type} · {v.colour}</div></div>
        <span className={v.inactive_reason ? "avl-off" : "avl-on"}>{v.inactive_reason ? "Inactive" : "Active"}</span>
      </header>
      <div className="avl-row"><b className="avl-plate">{v.reg_number}</b><VChip status={v.status}/></div>
      {v.inactive_reason && <p className="avl-note">{v.inactive_reason}</p>}
      <div className="avl-row"><span>Host</span><strong>{v.owner_name || "Unnamed host"}</strong></div>
      <div className="avl-row"><span>Host dues</span>
        <strong className={pending ? "avl-due" : ""}>{v.due_paise == null ? "Unavailable" : pending ? "Pending · " + money.format(v.due_paise / 100) : "No dues"}</strong>
      </div>
      <div className="avl-row"><span>Ride activity</span><b>{v.ongoing ? "On a ride" : v.upcoming ? v.upcoming + " upcoming" : "No current ride"}</b></div>
      <details>
        <summary>Vehicle details</summary>
        <dl>
          <dt>Host ID</dt><dd>{v.id_verified ? "Verified" : "Not verified"}</dd>
          <dt>Account</dt><dd>{v.suspended ? "Suspended" : "Active"}</dd>
          <dt>Rides posted</dt><dd>{v.ride_count}</dd>
          <dt>Completed</dt><dd>{v.completed}</dd>
          <dt>Upcoming</dt><dd>{v.upcoming}</dd>
          <dt>Submitted</dt><dd>{date(v.submitted_at)}</dd>
          <dt>Reviewed</dt><dd>{date(v.reviewed_at)}</dd>
          {files.map(([present,label])=><div key={label}><dt>{label}</dt><dd>{present ? "Uploaded" : "Not uploaded"}</dd></div>)}
        </dl>
        {v.reason && <p>Review note · {v.reason}</p>}
      </details>
    </article>
  );
}

function Directory() {
  const [query, setQuery] = useState({p_search:"",p_type:"all",p_filter:"all",p_offset:0});
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  function change(patch) {
    setResult(null);
    setError("");
    setQuery(prev => ({...prev, p_offset:0, ...patch}));
  }
  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const {data, error: problem} = await supabase.rpc("admin_vehicle_directory", query);
        if (problem) throw problem;
        if (!current) return;
        if (!data?.rows?.length && query.p_offset > 0) {
          setQuery(prev => ({...prev, p_offset:0}));
        } else if (Array.isArray(data?.rows)) setResult(data);
        else setError("Could not load the vehicle list.");
      } catch (e) {
        if (current) setError(e?.code === "PGRST202" ? "Vehicle List setup is incomplete. Run the vehicle list SQL in Supabase." : e?.message || "Could not load vehicles.");
      }
    }, query.p_search ? 250 : 0);
    return () => {current = false; clearTimeout(timer);};
  }, [query]);
  const offset = query.p_offset;
  return (
    <section className="avl" aria-label="Vehicle List">
      <div className="avl-row"><h2>Vehicle List</h2><button className="link" onClick={()=>change({p_offset:offset})}>Refresh</button></div>
      <input type="search" aria-label="Search by registration, model, colour or host" placeholder="Registration, model, colour or host" value={query.p_search} onChange={e=>change({p_search:e.target.value})} />
      <div className="avl-filters">
        <select aria-label="Vehicle type" value={query.p_type} onChange={e=>change({p_type:e.target.value})}>
          <option value="all">All types</option>
          {Object.entries(VEHICLES).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Status or dues" value={query.p_filter} onChange={e=>change({p_filter:e.target.value})}>
          <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
          <option value="pending">Payment pending</option><option value="clear">No dues</option>
        </select>
      </div>
      <p className="avl-note">Active means the vehicle and Host ID are verified, the account is active and fees do not block posting. Host dues are shared across all vehicles on that account.</p>
      {error ? <p className="msg err" role="alert">{error}</p> : !result ? <p role="status">Loading vehicles…</p> : <>
        <div className="avl-counts">
          <span><b>{result.total}</b>Vehicles</span><span><b>{result.active}</b>Active</span><span><b>{result.pending}</b>With dues</span>
        </div>
        <p className="avl-note" role="status">{result.matches ? `Showing ${offset+1}–${offset+result.rows.length} of ${result.matches}` : "No matching vehicles."}</p>
        {result.rows.map(v=><Vehicle key={v.id} row={v}/>)}
        {result.matches>20 && <div className="chips">
          <button disabled={offset===0} onClick={()=>change({p_offset:offset-20})}>Previous</button>
          <button disabled={offset+20>=result.matches} onClick={()=>change({p_offset:offset+20})}>Next</button>
        </div>}
      </>}
    </section>
  );
}

export default function AdminVehicleList({children}) {
  const [list,setList] = useState(false);
  return <>
    <div className="chips" style={{marginBlock:"14px"}} aria-label="Vehicle sections">
      <button className={!list ? "on":""} aria-pressed={!list} onClick={()=>setList(false)}>Verification</button>
      <button className={list ? "on":""} aria-pressed={list} onClick={()=>setList(true)}>Vehicle List</button>
    </div>
    {list ? <Directory/> : children}
  </>;
}
