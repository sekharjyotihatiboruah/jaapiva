import { useEffect, useState } from "react";
import { playSound } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import { VEHICLES, fmtTime, fmtWhen, dayLabel, todayIST } from "./lib/format.js";
import { PlaceOptions } from "./lib/places.jsx";
import { Avatar, Driving, Hero, IdBadge, Icon, RatingChip, Skeleton, Stops, VEHICLE_ICON, VehicleBadge } from "./lib/ui.jsx";
import { IdentityForm } from "./Verification.jsx";
import OngoingHero from "./Ongoing.jsx";

const PAGE = 10;
const POPULAR = [["Lengeri", "Moran"], ["Moran", "Lengeri"], ["Lengeri", "Dibrugarh"], ["Dibrugarh", "Lengeri"]];
const addDays = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const PROFILE_FIELDS = "display_name, avatar_url, identity_verified, rating_avg, rating_count";

// One ride card. It keeps its own "request a seat" state, so the same card works for search results and the feed.
function RideCard({ uid, item, nm, showDate, onOpenProfile }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [seats, setSeats] = useState(Math.min(item.wantSeats ?? 1, item.seats_available));
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const [pk, setPk] = useState(item.pickup);      // the rider can pick any stop on the ride to get on...
  const [dp, setDp] = useState(item.drop);        // ...and any later stop to get off

  const [checkingId, setCheckingId] = useState(false);
  const [verification, setVerification] = useState(null);

  async function checkIdentity() {
    setCheckingId(true);
    setErr("");
    const { data, error } = await supabase.from("identity_verifications")
      .select("status, full_name, id_type, reason").eq("user_id", uid).maybeSingle();
    setCheckingId(false);
    if (error) return setErr("Could not check your ID status. Try again.");
    if (data?.status === "verified") {
      setVerification(null);
      setOpen(true);
    } else {
      setVerification(data ?? { status: "not_submitted" });
      setOpen(false);
    }
  }

  function changePickup(v) {
    setPk(v);
    if (item.stops.indexOf(dp) <= item.stops.indexOf(v)) setDp(item.stops[item.stops.length - 1]);
  }

  async function send() {
    setSending(true); setErr("");
    const text = [pk === item.pickup && dp === item.drop ? item.wish : "", msg.trim()].filter(Boolean).join(". ").slice(0, 200);
    const { error } = await supabase.rpc("request_booking", {
      p_ride: item.id, p_pickup: pk, p_drop: dp, p_seats: Number(seats), p_message: text,
    });
    setSending(false);
    if (error?.code === "JP001") return checkIdentity();
    if (error) return setErr(error.message);
    playSound("request_sent");
    setSent(true); setOpen(false);
  }

  function stopName(id, forMap = false) {
    const label = id === item.stops[0] ? item.origin_label
      : id === item.stops.at(-1) ? item.destination_label : null;
    const place = nm(id);
    if (!label) return forMap ? `${place}, Assam` : place;
    return forMap ? `${label}, ${place}, Assam` : label;
  }

  const names = item.stops.map((id) => stopName(id));
  const a = item.stops.indexOf(pk), b = item.stops.indexOf(dp);
  const directions = new URLSearchParams({
    api: "1", origin: stopName(pk, true), destination: stopName(dp, true),
  });
  return (
    <article className="ride">
      <div className="rtop">
        <button className="avbtn" aria-label={`View ${item.driver_name}'s profile`} onClick={() => onOpenProfile?.(item.driver_id)}>
          <Avatar name={item.driver_name} url={item.avatar} size={46} />
        </button>
        <div className="who">
          <strong>{item.driver_name}</strong>
          <span className="sub">{VEHICLE_ICON[item.vehicle_type]} {VEHICLES[item.vehicle_type]} · {item.seats_available} seat{item.seats_available === 1 ? "" : "s"} free</span>
        </div>
        <span className="fare">{item.fare != null ? `₹${item.fare}` : "Free"}</span>
      </div>
      <div className="badges">
        {item.identity_verified && <IdBadge />}
        {item.vehicle_verified && <VehicleBadge />}
        <RatingChip avg={item.rating_avg} count={item.rating_count} />
      </div>
      <div className="when">{showDate ? fmtWhen(item.departs_at) : fmtTime(item.departs_at)}</div>
      <Stops names={names} from={a} to={b} />
      {a >= 0 && b > a && (
        <a className="link directions-link" href={`https://www.google.com/maps/dir/?${directions}`}
          target="_blank" rel="noopener noreferrer" aria-label="Directions in Google Maps (opens in a new tab)">
          <Icon name="directions" size={18} /> Directions
        </a>
      )}
      {item.pickup_notes && <p className="hint">📍 {item.pickup_notes}</p>}
      {item.route_note && <p className="hint">Road: {item.route_note}</p>}
      {item.warns?.map((w) => <p className="hint warn" key={w}>{w}</p>)}
      {sent ? (
        <p className="msg ok">Request sent. Check the My trips tab for the Host's reply.</p>
      ) : verification ? (
        <div className="reqbox">
          <strong>Verify your ID to request a ride</strong>
          {["pending", "under_review"].includes(verification.status) ? (
            <>
              <p className="hint">Your ID is under review. You can request a seat once it’s approved.</p>
              <button className="outline" disabled={checkingId} onClick={checkIdentity}>{checkingId ? "Checking…" : "Check status"}</button>
            </>
          ) : (
            <>
              <p className="hint">Submit one ID document for review.</p>
              {verification.reason && <p className="msg err">{verification.reason}</p>}
              <IdentityForm uid={uid} previous={verification}
                onDone={() => setVerification({ status: "pending" })}
                onCancel={() => setVerification(null)} />
            </>
          )}
          {err && <p className="msg err" role="alert">{err}</p>}
        </div>
      ) : open ? (
        <div className="reqbox">
          {item.stops.length > 2 && (
            <div className="two">
              <label>Pickup
                <select value={pk} onChange={(e) => changePickup(Number(e.target.value))}>
                  {item.stops.slice(0, -1).map((id) => <option key={id} value={id}>{stopName(id)}</option>)}
                </select>
              </label>
              <label>Drop-off
                <select value={dp} onChange={(e) => setDp(Number(e.target.value))}>
                  {item.stops.slice(item.stops.indexOf(pk) + 1).map((id) => <option key={id} value={id}>{stopName(id)}</option>)}
                </select>
              </label>
            </div>
          )}
          <div className="two">
            <label>Seats
              <select value={seats} onChange={(e) => setSeats(e.target.value)}>
                {Array.from({ length: Math.min(4, item.seats_available) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={120} placeholder="Suggest a pickup or drop-off landmark (optional)" />
          {err && <p className="msg err" role="alert">{err}</p>}
          <button className="primary" disabled={sending} onClick={send}>{sending ? "Sending…" : `Request ${seats} seat${Number(seats) > 1 ? "s" : ""}`}</button>
        </div>
      ) : (
        <>
          {err && <p className="msg err" role="alert">{err}</p>}
          <button className="primary" disabled={checkingId} onClick={checkIdentity}>{checkingId ? "Checking…" : "Request a seat"}</button>
        </>
      )}
    </article>
  );
}

export default function FindRide({ uid, places, name = "", onPost, active, onViewActive, onFinishActive, finishing, onOpenProfile }) {
  const [origin, setOrigin] = useState("");
  const [dest, setDest] = useState("");
  const [date, setDate] = useState(todayIST());
  const [seats, setSeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);   // null = no search yet
  const [searchNo, setSearchNo] = useState(0);
  const [feed, setFeed] = useState(null);         // null = loading
  const [more, setMore] = useState(false);
  const [feedBusy, setFeedBusy] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [compact, setCompact] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const nm = (id) => places.find((p) => p.id === Number(id))?.name ?? "?";
  const idOf = (n) => places.find((p) => p.name === n)?.id;
  const quick = POPULAR.map(([a, b]) => [a, b, idOf(a), idOf(b)]).filter((r) => r[2] && r[3]);

  // Upcoming open rides, soonest first, newest page appended on "Show more".
  async function loadFeed(start = 0) {
    setFeedBusy(true); setFeedError("");
    const now = Date.now();
    const { data, error } = await supabase.from("rides")
      .select(`id, driver_id, departs_at, vehicle_type, vehicle_verified, seats_available, fuel_contribution_inr, pickup_notes, route_note, origin_label, destination_label, profiles(${PROFILE_FIELDS}), ride_stops(place_id, seq)`)
      .eq("status", "open").gt("seats_available", 0).neq("driver_id", uid)
      .gt("departs_at", new Date(now).toISOString()).lt("departs_at", new Date(now + 14 * 864e5).toISOString())
      .order("departs_at").range(start, start + PAGE - 1);
    setFeedBusy(false);
    if (error) { setFeedError("Could not load rides. Please try again."); if (start === 0) setFeed([]); return; }
    const rows = data.map((r) => {
      const stops = [...r.ride_stops].sort((x, y) => x.seq - y.seq).map((s) => s.place_id);
      return { id: r.id, driver_id: r.driver_id, driver_name: r.profiles?.display_name ?? "Neighbour", avatar: r.profiles?.avatar_url ?? null,
        identity_verified: r.profiles?.identity_verified, rating_avg: r.profiles?.rating_avg, rating_count: r.profiles?.rating_count,
        vehicle_verified: r.vehicle_verified, departs_at: r.departs_at, vehicle_type: r.vehicle_type, seats_available: r.seats_available,
        fare: r.fuel_contribution_inr, pickup_notes: r.pickup_notes, route_note: r.route_note, origin_label: r.origin_label, destination_label: r.destination_label,
        stops, pickup: stops[0], drop: stops[stops.length - 1] };
    });
    setFeed((old) => (start === 0 ? rows : [...(old ?? []), ...rows]));
    setMore(rows.length === PAGE);
  }
  useEffect(() => { loadFeed(0); }, [uid]);

  // The search card stays at the top; once you scroll down it folds the date and seat rows to save space.
  useEffect(() => {
    const on = () => {
      const y = window.scrollY;
      setCompact((c) => (c ? y > 150 : y > 300));
      if (y < 150) setMoreOpen(false);
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  async function search(e, o = origin, d = dest) {
    e?.preventDefault();
    setError("");
    if (!o || !d) return setError("Choose where you are starting and where you are going.");
    if (String(o) === String(d)) return setError("Start and destination must be different.");
    setBusy(true);
    const { data, error } = await supabase.rpc("search_rides", {
      p_origin: Number(o), p_dest: Number(d), p_date: date, p_seats: Number(seats),
    });
    if (error) { setBusy(false); return setError("Search failed. Please try again."); }
    const stopsBy = {}, extra = {};
    if (data.length) {
      const ids = data.map((r) => r.ride_id);
      const [{ data: rows }, { data: rs }] = await Promise.all([
        supabase.from("ride_stops").select("ride_id, place_id, seq").in("ride_id", ids),
        supabase.from("rides").select(`id, driver_id, vehicle_verified, origin_label, destination_label, profiles(${PROFILE_FIELDS})`).in("id", ids),
      ]);
      (rows ?? []).forEach((s) => (stopsBy[s.ride_id] ||= []).push(s));
      Object.values(stopsBy).forEach((l) => l.sort((x, y) => x.seq - y.seq));
      (rs ?? []).forEach((r) => (extra[r.id] = r));
    }
    const items = data.map((r) => {
      const warns = [];
      const wish = [];
      if (!r.pickup_exact) { warns.push(`Pickup at ${nm(o)}: please ask the Host.`); wish.push(`Pickup at ${nm(o)}`); }
      if (!r.drop_exact) { warns.push(`Drop-off at ${nm(d)}: please ask the Host.`); wish.push(`Drop-off at ${nm(d)}`); }
      const x = extra[r.ride_id];
      return { id: r.ride_id, driver_id: x?.driver_id, driver_name: r.driver_name, avatar: x?.profiles?.avatar_url, identity_verified: x?.profiles?.identity_verified,
        rating_avg: x?.profiles?.rating_avg, rating_count: x?.profiles?.rating_count, vehicle_verified: x?.vehicle_verified,
        departs_at: r.departs_at, vehicle_type: r.vehicle_type, seats_available: r.seats_available, fare: r.fuel_contribution_inr,
        pickup_notes: r.pickup_notes, route_note: r.route_note, origin_label: x?.origin_label, destination_label: x?.destination_label, stops: (stopsBy[r.ride_id] ?? []).map((s) => s.place_id),
        pickup: r.match_pickup, drop: r.match_drop, warns, wish: wish.join(", "), wantSeats: Number(seats) };
    });
    setResults(items); setSearchNo((n) => n + 1); setBusy(false);
  }

  function pick(oId, dId) { setOrigin(String(oId)); setDest(String(dId)); search(null, oId, dId); }
  function swap() { setOrigin(dest); setDest(origin); }

  const first = name.split(" ")[0] || "there";
  const shown = new Set((results ?? []).map((r) => r.id));
  const rest = (feed ?? []).filter((r) => !shown.has(r.id));
  let lastDay = "";

  return (
    <div>
      <div key={active ? "ongoing" : "normal"} className="herowrap">
        {active
          ? <OngoingHero ride={active} onView={onViewActive} onFinish={onFinishActive} busy={finishing} />
          : <Hero title={<>Hi, {first} <span className="wave">👋</span></>} text="Where are you heading today?" />}
      </div>
      {quick.length > 0 && (
        <div className="chips" style={{ marginBottom: 14 }}>
          {quick.map(([a, b, ai, bi]) => <button key={a + b} onClick={() => pick(ai, bi)}>{a} → {b}</button>)}
        </div>
      )}
      <div className={`stickysearch${compact ? " compact" : ""}`}>
      <form className="card" onSubmit={search}>
        <div className="fromto">
          <label>From
            <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              <option value="">Choose…</option>
              <PlaceOptions places={places} />
            </select>
          </label>
          <button type="button" className="swap" aria-label="Swap start and destination" onClick={swap}><Icon name="swap" size={20} /></button>
          <label>To
            <select value={dest} onChange={(e) => setDest(e.target.value)}>
              <option value="">Choose…</option>
              <PlaceOptions places={places} />
            </select>
          </label>
        </div>
        <div className={`collapse${compact && !moreOpen ? " shut" : ""}`}>
          <div className="collapse-in">
        <div className="two">
          <label>Date<input type="date" value={date} min={todayIST()} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>Seats needed
            <select value={seats} onChange={(e) => setSeats(e.target.value)}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        <div className="chips">
          <button type="button" onClick={() => setDate(todayIST())}>Today</button>
          <button type="button" onClick={() => setDate(addDays(todayIST(), 1))}>Tomorrow</button>
        </div>
          </div>
        </div>
        {compact && (
          <button type="button" className="link subtle" onClick={() => setMoreOpen((v) => !v)}>{moreOpen ? "Hide date & seats" : "Date & seats"}</button>
        )}
        {error && <p className="msg err" role="alert">{error}</p>}
        <button className="primary cta" disabled={busy}>{busy ? "Searching…" : "Find rides"}</button>
      </form>
      </div>
      {busy && <Driving />}

      {results && (
        <>
          <div className="sectionhead"><h3>Search results</h3><button className="link" onClick={() => setResults(null)}>Clear</button></div>
          {results.length === 0
            ? <div className="empty"><div className="big">🔍</div>No rides match that search yet.<br />Other upcoming rides are shown below.</div>
            : results.map((r) => <RideCard uid={uid} key={`${searchNo}-${r.id}`} item={r} nm={nm} showDate onOpenProfile={onOpenProfile} />)}
        </>
      )}

      <div className="sectionhead"><h3>Upcoming rides</h3>
        <button type="button" className="refresh" onClick={() => loadFeed(0)} disabled={feedBusy}><span className={feedBusy ? "spin" : ""}><Icon name="refresh" size={16} /></span> Refresh</button></div>
      {feed === null && <Skeleton n={3} />}
      {feedError && <p className="msg err" role="alert">{feedError}</p>}
      {feed && rest.length === 0 && !feedBusy && !feedError && (
        <div className="empty"><div className="big">🚗</div>No upcoming rides yet.<br />Be the first: share your empty seats.<br />
          <button className="primary" style={{ marginTop: 12 }} onClick={onPost}>Post a ride</button></div>
      )}
      {rest.map((r) => {
        const label = dayLabel(r.departs_at);
        const head = label !== lastDay ? <h4 className="dayhead">{label}</h4> : null;
        lastDay = label;
        return <div key={r.id}>{head}<RideCard uid={uid} item={r} nm={nm} onOpenProfile={onOpenProfile} /></div>;
      })}
      {more && <button className="outline" disabled={feedBusy} onClick={() => loadFeed(feed.length)}>{feedBusy ? "Loading…" : "Show more rides"}</button>}
    </div>
  );
}
