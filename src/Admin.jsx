import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { fmtWhen } from "./lib/format.js";
import { useConfirm } from "./lib/confirm.jsx";
import { IdentityAdmin, ReviewsAdmin, VehiclesAdmin } from "./AdminTrust.jsx";

import { RidesAdmin, SettingsAdmin, UsersAdmin } from "./AdminOperations.jsx";
import AdminFinance from "./AdminFinance.jsx";
import AdminAds from "./AdminAds.jsx";
import AdminVehicleList from "./AdminVehicleList.jsx";

const REASON = { no_show: "Did not show up", unsafe: "Unsafe", harassment: "Harassment", fraud: "Fraud or fake details", other: "Something else" };
const FILTERS = [["open", "Open"], ["resolved", "Resolved"], ["all", "All"]];
const SECTIONS = [["users", "Users"], ["rides", "Rides"], ["settings", "App controls"], ["finance", "Platform fees"], ["ads", "Sponsored ads"], ["reports", "Reports"], ["identity", "Identity"], ["vehicles", "Vehicles"], ["reviews", "Reviews"]];

function ReportsAdmin() {
  const confirm = useConfirm();
  const [filter, setFilter] = useState("open");
  const [rows, setRows] = useState(null);
  const [phones, setPhones] = useState({});
  const [error, setError] = useState("");

  async function load(f = filter) {
    setError("");
    const { data, error } = await supabase.rpc("admin_list_reports", { p_status: f });
    if (error) return setError(error.message);
    setRows(data);
  }
  useEffect(() => { load(filter); }, [filter]);

  async function run(fn, args, ask) {
    if (ask && !(await confirm(ask))) return;
    const { error } = await supabase.rpc(fn, args);
    if (error) setError(error.message);
    load();
  }
  async function showPhone(id) {
    const { data, error } = await supabase.rpc("admin_contact", { p_user: id });
    if (error) return setError(error.message);
    setPhones({ ...phones, [id]: data ? `+${data}` : "No number on file" });
  }

  return (
    <div>
      <div className="chips">
        {FILTERS.map(([k, v]) => (
          <button key={k} aria-pressed={filter === k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{v}</button>
        ))}
      </div>
      {error && <p className="msg err" role="alert">{error}</p>}
      {rows === null && !error && <p className="hint">Loading…</p>}
      {rows && rows.length === 0 && <div className="empty">No reports here.</div>}
      {rows && rows.map((r) => (
        <article className="ride" key={r.r_id}>
          <div className="top"><strong>{REASON[r.r_reason] ?? r.r_reason}</strong><span className={`badge ${r.r_status}`}>{r.r_status}</span></div>
          <p className="hint">{fmtWhen(r.r_created)}</p>
          <p><strong>{r.reporter_name}</strong> reported <strong>{r.reported_name}</strong>{r.reported_suspended && " (suspended)"}</p>
          {r.r_details && <p className="hint">“{r.r_details}”</p>}
          {phones[r.reported] ? <p className="hint">Reported person: {phones[r.reported]}</p>
            : <button className="link" onClick={() => showPhone(r.reported)}>Show reported person’s phone</button>}
          <div className="btns">
            <button onClick={() => run("admin_set_report_status", { p_report: r.r_id, p_status: "reviewing" })}>Reviewing</button>
            <button onClick={() => run("admin_set_report_status", { p_report: r.r_id, p_status: "resolved" })}>Resolve</button>
            <button onClick={() => run("admin_set_report_status", { p_report: r.r_id, p_status: "dismissed" })}>Dismiss</button>
          </div>
          {r.reported && <div className="btns">
            {r.reported_suspended
              ? <button onClick={() => run("admin_restore", { p_user: r.reported }, { title: `Restore ${r.reported_name}?`, message: "They will be able to post and request rides again.", confirmLabel: "Restore user" })}>Restore user</button>
              : <button onClick={() => run("admin_suspend", { p_user: r.reported }, { title: `Suspend ${r.reported_name}?`, danger: true, message: "Their rides and requests will be cancelled and they will be locked out until you restore them.", confirmLabel: "Suspend user" })}>Suspend user</button>}
          </div>}
        </article>
      ))}
    </div>
  );
}

export default function Admin({ places = [] }) {
  const [section, setSection] = useState("users");
  return (
    <div>
      <div className="chips admin-sections" role="tablist" aria-label="Admin sections">
        {SECTIONS.map(([k, v]) => (
          <button key={k} role="tab" aria-selected={section === k} aria-pressed={section === k} className={section === k ? "on" : ""} onClick={() => setSection(k)}>{v}</button>
        ))}
      </div>
      {section === "users" && <UsersAdmin />}
      {section === "rides" && <RidesAdmin />}
      {section === "settings" && <SettingsAdmin />}
      {section === "finance" && <AdminFinance />}
      {section === "ads" && <AdminAds places={places} />}
      {section === "reports" && <ReportsAdmin />}
      {section === "identity" && <IdentityAdmin />}
      {section === "vehicles" && <AdminVehicleList><VehiclesAdmin /></AdminVehicleList>}
      {section === "reviews" && <ReviewsAdmin />}
    </div>
  );
}
