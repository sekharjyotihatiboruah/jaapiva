import RideRoute from "./RideRoute.jsx";
import { CancelRideButton } from "./RideButtons.jsx";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { fmtWhen, formatSeatAvailability } from "./lib/format.js";

const PAGE_SIZE = 25;
const date = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const label = (value) => value.replaceAll("_", " ");

function useAdminQuery(rpc, filterParam, filter) {
  const [result, setResult] = useState({ rows: null, error: "" });
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setResult({ rows: null, error: "" });
    const args = filterParam ? { [filterParam]: filter, p_offset: offset } : {};
    supabase.rpc(rpc, args).then(({ data, error }) => {
      if (active) setResult({ rows: data, error: error?.message ?? "" });
    });
    return () => { active = false; };
  }, [rpc, filterParam, filter, offset, revision]);
  return { ...result, offset, setOffset, reload: () => setRevision((value) => value + 1) };
}

function QueryState({ result, empty }) {
  if (result.error) return <p className="msg err" role="alert">{result.error} <button onClick={result.reload}>Retry</button></p>;
  if (!result.rows) return <p role="status">Loading…</p>;
  if (!result.rows.length) return <p>{empty}</p>;
  return null;
}

function Pagination({ result }) {
  if (!result.offset && (result.rows?.length ?? 0) <= PAGE_SIZE) return null;
  return (
    <div className="btns">
      <button disabled={!result.offset} onClick={() => result.setOffset(result.offset - PAGE_SIZE)}>Previous</button>
      <span>Page {result.offset / PAGE_SIZE + 1}</span>
      <button disabled={(result.rows?.length ?? 0) <= PAGE_SIZE} onClick={() => result.setOffset(result.offset + PAGE_SIZE)}>Next</button>
    </div>
  );
}

function useAdminAction(reload) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(rpc, args, options) {
    setBusy(true);
    setError("");
    try {
      if (!(await confirm(options))) return;
      const { error } = await supabase.rpc(rpc, args);
      if (error) throw error;
      reload();
    } catch (error) {
      setError(error.message || "Could not complete the action.");
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error };
}

function ActionError({ action }) {
  return action.error && <p className="msg err" role="alert">{action.error}</p>;
}

function UserDetails({ id }) {
  const [result, setResult] = useState({ data: null, error: "" });
  useEffect(() => {
    let active = true;
    supabase.rpc("admin_user_details", { p_user: id }).maybeSingle().then(({ data, error }) => {
      if (active) setResult({ data, error: error?.message ?? (data ? "" : "Account no longer exists.") });
    });
    return () => { active = false; };
  }, [id]);
  if (result.error) return <p className="msg err" role="alert">{result.error}</p>;
  if (!result.data) return <p role="status">Loading account details…</p>;
  const user = result.data;
  return (
    <dl>
      <dt>Account ID</dt><dd style={{ overflowWrap: "anywhere" }}>{id}</dd>
      <dt>Phone</dt><dd>{user.phone ? "+" + user.phone.replace(/^\+/, "") : "—"}</dd>
      <dt>Email</dt><dd>{user.email || "—"}</dd>
      <dt>Last sign-in</dt><dd>{date(user.last_sign_in_at)}</dd>
      <dt>Bio</dt><dd>{user.bio || "—"}</dd>
      <dt>Identity review</dt><dd>{label(user.identity_status)}</dd>
      <dt>Activity</dt><dd>{user.vehicles} vehicles · {user.rides} rides · {user.requests} requests</dd>
    </dl>
  );
}

export function UsersAdmin() {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const result = useAdminQuery("admin_list_users", "p_search", search);
  const action = useAdminAction(result.reload);
  return (
    <section>
      <form className="card" onSubmit={(event) => {
        event.preventDefault();
        setSearch(draft.trim());
        result.setOffset(0);
        setSelected(null);
      }}>
        <label>Find an account
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Name or exact account ID" maxLength={100} />
        </label>
        <button>Search</button>
      </form>
      <ActionError action={action} />
      <QueryState result={result} empty="No accounts match this search." />
      {result.rows?.slice(0, PAGE_SIZE).map((user) => {
        const verb = user.suspended ? "Restore" : "Suspend";
        return (
          <article className="ride" key={user.id}>
            <div className="top"><strong>{user.display_name}</strong><span>{user.administrator ? "Admin" : user.suspended ? "Suspended" : user.has_profile ? "Active" : "Profile pending"}</span></div>
            <p className="hint">Joined {date(user.created_at)} · {user.phone_verified ? "Phone verified" : "Phone unverified"} · {user.identity_verified ? "Identity verified" : "Identity unverified"}</p>
            <div className="btns">
              <button aria-expanded={selected === user.id} onClick={() => setSelected(selected === user.id ? null : user.id)}>{selected === user.id ? "Hide details" : "View details"}</button>
              {user.has_profile && !user.administrator && <button disabled={action.busy} onClick={() => action.run(
                user.suspended ? "admin_restore" : "admin_suspend", { p_user: user.id },
                { title: `${verb} ${user.display_name}?`, danger: !user.suspended, confirmLabel: verb,
                  message: user.suspended ? "This account can post and request rides again." : "This blocks ride access and cancels affected rides and requests." }
              )}>{verb} user</button>}
            </div>
            {selected === user.id && <UserDetails id={user.id} />}
          </article>
        );
      })}
      <Pagination result={result} />
    </section>
  );
}

export function RidesAdmin() {
  const [status, setStatus] = useState("all");
  const result = useAdminQuery("admin_list_rides", "p_status", status);
  const action = useAdminAction(result.reload);
  return (
    <section>
      <label>Ride status
        <select value={status} onChange={(event) => { setStatus(event.target.value); result.setOffset(0); }}>
          {["all", "open", "full", "started", "completed", "cancelled"].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <ActionError action={action} />
      <QueryState result={result} empty="No rides match this filter." />
      {result.rows?.slice(0, PAGE_SIZE).map((ride) => (
        <article className="ride" key={ride.id}>
          <div className="top"><RideRoute compact names={[ride.origin, ride.destination]} /><span>{ride.status}</span></div>
          <p className="hint">{fmtWhen(ride.departs_at)} · Host {ride.host} · {formatSeatAvailability(ride.seats_available, ride.seats_total)}</p>
          {["open", "full"].includes(ride.status) && <CancelRideButton disabled={action.busy} onClick={() => action.run("cancel_ride", { p_ride: ride.id }, {
            title: "Cancel this ride?", danger: true, confirmLabel: "Cancel ride",
            message: "Pending and accepted seat requests will be cancelled and affected Dosts will be notified.",
          })} />}
        </article>
      ))}
      <Pagination result={result} />
    </section>
  );
}

export function SettingsAdmin() {
  const result = useAdminQuery("admin_get_operations");
  const action = useAdminAction(result.reload);
  const settings = result.rows?.[0];
  return (
    <section>
      <ActionError action={action} />
      <QueryState result={result} empty="App controls are unavailable." />
      {settings && (
        <div className="card">
          <h2>Ride activity</h2>
          <p className="hint">Current rides and existing requests can still be managed when new activity is paused.</p>
          {[["posting", "Ride posting"], ["requests", "Seat requests"]].map(([key, name]) => {
            const paused = settings[key + "_paused"];
            const verb = paused ? "Resume" : "Pause";
            return (
              <div key={key} className="btns">
                <span>{name} · {paused ? "Paused" : "Open"}</span>
                <button disabled={action.busy} onClick={() => action.run("admin_set_operation", { p_operation: key, p_paused: !paused }, {
                  title: `${verb} new ${name.toLowerCase()}?`, confirmLabel: verb, danger: !paused,
                })}>{verb}</button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
