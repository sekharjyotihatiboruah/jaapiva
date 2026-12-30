import RideRoute from "./RideRoute.jsx";
import RequestPanel from "./RequestPanel.jsx";
import { useEffect, useState, useMemo } from "react";
import { playSound } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import { VEHICLES, fmtTime, fmtWhen, dayLabel, todayIST, formatSeatAvailability } from "./lib/format.js";
import { PlaceOptions } from "./lib/places.jsx";
import { Avatar, Driving, Hero, Icon, RatingChip, Skeleton, VEHICLE_ICON, VehicleBadge } from "./lib/ui.jsx";
import { IdentityForm } from "./Verification.jsx";
import { RideEndpoint } from "./lib/RideEndpoint.jsx";
import { routeStops } from "./lib/rideLocations.js";
import OngoingHero from "./Ongoing.jsx";
import SponsoredAd from "./SponsoredAd.jsx";

import "./MobileRide.css";

const PAGE = 10;
const POPULAR = [["Lengeri", "Moran"], ["Moran", "Lengeri"], ["Lengeri", "Dibrugarh"], ["Dibrugarh", "Lengeri"]];
const addDays = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const PROFILE_FIELDS = "display_name, avatar_url, identity_verified, rating_avg, rating_count";

function Departure({ at }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const mins = Math.ceil((Date.parse(at) - now) / 60000);
  const hours = Math.floor(mins / 60);
  const remaining = [hours && hours + " hr", mins % 60 && mins % 60 + " min"].filter(Boolean).join(" ");
  return <div className="jrc-time">
    <time dateTime={at}>{dayLabel(at)} · {fmtTime(at)}</time>
    {mins < 1440 && <span>{mins <= 0 ? "Departure time passed" : "Leaves in " + remaining}</span>}
  </div>;
}

// One ride card. It keeps its own "request a seat" state, so the same card works for search results and the feed.
function RideCard({ uid, item, nm, onOpenProfile, feeBlocked, feeEnabled, feePaise, onFees }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [seats, setSeats] = useState(Math.min(4, item.wantSeats ?? 1, item.seats_available));
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const route = routeStops(item, item.stops, nm);
  const last = route.length - 1;
  const pickupIndex = item.pickup == null ? 0 : route.findIndex(stop => stop.id === item.pickup);
  const dropIndex = item.drop == null ? last : route.findIndex(stop => stop.id === item.drop);
  const [a, setPickup] = useState(Math.max(0, pickupIndex));
  const [b, setDrop] = useState(dropIndex > a ? dropIndex : last);

  const [verified, setVerified] = useState(false);
  const [checkingId, setCheckingId] = useState(false);
  const [verification, setVerification] = useState(null);

  async function checkIdentity() {
    setCheckingId(true);
    setErr("");
    setVerified(false);
    try {
      const { data, error } = await supabase.from("identity_verifications")
        .select("status, full_name, id_type, reason, id_path, selfie_path, full_body_path").eq("user_id", uid).maybeSingle();
      if (error) throw error;
      setVerified(data?.status === "verified");
      setVerification(data?.status === "verified" ? null : data ?? { status: "not_submitted" });
    } catch {
      setVerification(null);
      setErr("Could not check your ID status. Please try again.");
    } finally { setCheckingId(false); }
  }

  function changePickup(index) {
    setPickup(index);
    if (b <= index) setDrop(last);
  }

  async function send() {
    if (!verified || sending || sent || feeBlocked || seats > item.seats_available) return;
    setSending(true); setErr("");
    const text = [a === pickupIndex && b === dropIndex ? item.wish : "", msg.trim()].filter(Boolean).join(". ").slice(0, 200);
    try {
      const { error } = await supabase.rpc("request_booking", {
        p_ride: item.id, p_pickup: route[a].id, p_drop: route[b].id, p_seats: Number(seats), p_message: text,
      });
      if (error?.code === "JP001") return checkIdentity();
      if (error) return setErr(error.message || "Could not send the request.");
      setSent(true);
      playSound("request_sent");
    } catch {
      setErr("Could not confirm delivery. Check My Trips before trying again.");
    } finally { setSending(false); }
  }

  const stage = sent ? "sent" : checkingId ? "checking" : verification ? verification.status : verified ? "review" : "error";
  const closePanel = () => setOpen(false);
  const seatLabel = seats + (Number(seats) === 1 ? " seat" : " seats");
  const names = route.map(stop => stop.name);
  const mapName = stop => {
    const place = stop.id == null ? null : nm(stop.id);
    return [stop.name, place && place !== stop.name ? place : null, "Assam"].filter(Boolean).join(", ");
  };
  const directions = new URLSearchParams({
    api: "1", origin: mapName(route[a]), destination: mapName(route[b]),
  });
  return (
    <article className="ride jrc">
      <Departure at={item.departs_at} />
      <div className="jrc-trip">
        <RideRoute names={names} from={a} to={b} />
        <div className="jrc-price">{item.fare != null ? <>₹{item.fare}<small>per seat</small></> : "Free"}</div>
      </div>
      <div className="jrc-host">
        <button type="button" disabled={!item.driver_id} onClick={() => onOpenProfile?.(item.driver_id, item.id)}
          aria-label={"View " + item.driver_name + "’s profile" + (item.identity_verified ? ", ID verified" : "")}>
          <Avatar name={item.driver_name} url={item.avatar} size={44} />
          <span><strong>{item.driver_name}{item.identity_verified && <svg className="jrc-id" role="img" aria-label="ID verified" viewBox="0 0 24 24">
            <title>ID verified</title>
            <path fill="currentColor" d="M12 0 15 2.3 18.1 1.6 19.4 5 22.6 6 22 9.4 24 12 22 14.6 22.6 18 19.4 19 18.1 22.4 15 21.7 12 24 9 21.7 5.9 22.4 4.6 19 1.4 18 2 14.6 0 12 2 9.4 1.4 6 4.6 5 5.9 1.6 9 2.3Z"/>
            <path d="m6.8 12 3.4 3.4 7-7" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>}</strong><small>{VEHICLE_ICON[item.vehicle_type]} {VEHICLES[item.vehicle_type]} · View profile ›</small></span>
        </button>
        <RatingChip avg={item.rating_avg} count={item.rating_count} />
      </div>
      <div className="jrc-info">
        <strong>{formatSeatAvailability(item.seats_available)}</strong>
        {item.vehicle_verified && <VehicleBadge />}
      </div>
      {item.pickup_notes && <p className="hint">📍 {item.pickup_notes}</p>}
      {item.route_note && <p className="hint">Road: {item.route_note}</p>}
      {item.warns?.map((w) => <p className="hint warn" key={w}>{w}</p>)}
      <div className="jrc-actions">
        <a className="jrc-gloss" href={"https://www.google.com/maps/dir/?" + directions}
          target="_blank" rel="noopener noreferrer" aria-label="Directions in Google Maps (opens in a new tab)">
          <Icon name="directions" size={19} /> Directions
        </a>
        {sent ? <strong>Request sent ✓</strong>
          : feeBlocked ? <button className="outline jrc-gloss" onClick={onFees}>Settle fees to request</button>
          : <button className="primary jrc-gloss" aria-haspopup="dialog" disabled={checkingId}
              onClick={() => { setOpen(true); checkIdentity(); }}>Choose seats <span aria-hidden="true">→</span></button>}
      </div>
      {sent && <p className="msg ok">Check My Trips for the Host’s reply.</p>}
      {open && <RequestPanel stage={stage} onClose={closePanel} sending={sending}
        title={sent ? "Request sent" : verification ? "Verify your ID" : "Review your request"}
        footer={sent ? <button className="primary jrc-gloss" onClick={closePanel}>Done</button> :
          verified && <>
            {err && <p className="msg err" role="alert">{err}</p>}
            {feeBlocked && <p role="alert">Settle your platform fees to request a seat.</p>}
            <button className="primary jrc-gloss" disabled={sending || feeBlocked || seats > item.seats_available}
              onClick={send}>{sending ? "Sending…" : "Send request · " + seatLabel}</button>
          </>}>
        {sent ? <div className="jr-success" role="status">
          <Icon name="check" size={34} />
          <RideRoute compact names={[names[a], names[b]]} />
          <p>You requested {seatLabel} from {item.driver_name}. Check My Trips for the Host’s reply.</p>
        </div> : checkingId ? <p role="status">Checking your ID status…</p>
        : verification ? (
        <div className="reqbox">

          {["pending", "under_review"].includes(verification.status) ? (
            <>
              <p className="hint">Your ID is under review. You can request a seat once it’s approved.</p>
              <button className="outline" disabled={checkingId} onClick={checkIdentity}>{checkingId ? "Checking…" : "Check status"}</button>
            </>
          ) : (
            <>
              <p className="hint">Submit your ID document, a selfie and a full-body photo for review.</p>
              {verification.reason && <p className="msg err">{verification.reason}</p>}
              <IdentityForm uid={uid} previous={verification}
                onDone={() => setVerification({ status: "pending" })}
                onCancel={closePanel} />
            </>
          )}
          {err && <p className="msg err" role="alert">{err}</p>}
        </div>
        ) : !verified ? <>
          <p role="alert">{err}</p><button className="outline" onClick={checkIdentity}>Try again</button>
        </> : <>
          <div className="jr-route">
            <RideRoute compact names={[names[a], names[b]]} />
            <span>{fmtWhen(item.departs_at)} · {item.driver_name}</span>
          </div>
          <p className="jr-draft">Not sent yet · Review your details below.</p>
          {route.length > 2 && (
            <div className="two">
              <label>Pickup
                <select disabled={sending} value={a} onChange={(e) => changePickup(Number(e.target.value))}>
                  {route.slice(0, -1).map((stop, i) => <option key={i} value={i}>{stop.name}</option>)}
                </select>
              </label>
              <label>Drop-off
                <select disabled={sending} value={b} onChange={(e) => setDrop(Number(e.target.value))}>
                  {route.slice(a + 1).map((stop, i) => <option key={a + 1 + i} value={a + 1 + i}>{stop.name}</option>)}
                </select>
              </label>
            </div>
          )}
          <div className="jr-seats" role="group" aria-label="Choose seats">
            <strong>Seats</strong>
            {Array.from({length: Math.min(4, item.seats_available)}, (_, i) =>
              <button key={i} type="button" disabled={sending} aria-pressed={Number(seats) === i+1}
                onClick={() => setSeats(i+1)}>{i+1}</button>)}
          </div>
          <label><span>Pickup or drop-off landmark <small>(optional)</small></span>
            <textarea rows={2} disabled={sending} value={msg} onChange={e => setMsg(e.target.value)}
              maxLength={120} placeholder="e.g. Near Moran bus stand" />
          </label>
          {feeEnabled && <p className="hint">Jaapiva platform fee: ₹{(Number(feePaise)/100*Number(seats)).toFixed(2)} · recorded when the Host starts the ride.</p>}
        </>}
      </RequestPanel>}
    </article>
  );
}

export default function FindRide({ uid, places, name = "", onPost, active, onViewActive, onFinishActive, finishing, onOpenProfile, feeBlocked = false, feeEnabled = false, feePaise = 200, onFees }) {
  const [origin, setOrigin] = useState("");
  const [dest, setDest] = useState("");
  const [originLabel, setOriginLabel] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [date, setDate] = useState(todayIST());
  const [seats, setSeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null);   // null = no search yet
  const [searchNo, setSearchNo] = useState(0);
  const [adRoute, setAdRoute] = useState(null);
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
      .select(`id, driver_id, departs_at, vehicle_type, vehicle_verified, seats_available, fuel_contribution_inr, pickup_notes, route_note, origin_place_id, destination_place_id, origin_label, destination_label, profiles(${PROFILE_FIELDS}), ride_stops(place_id, seq)`)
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
        fare: r.fuel_contribution_inr, pickup_notes: r.pickup_notes, route_note: r.route_note, origin_place_id: r.origin_place_id, destination_place_id: r.destination_place_id, origin_label: r.origin_label, destination_label: r.destination_label,
        stops, pickup: r.origin_place_id, drop: r.destination_place_id };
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
    const oLabel = places.find(p => p.id === Number(o))?.name || originLabel.trim();
    const dLabel = places.find(p => p.id === Number(d))?.name || destinationLabel.trim();
    if (!oLabel || !dLabel) return setError("Choose where you are starting and where you are going.");
    if (oLabel.toLowerCase() === dLabel.toLowerCase()) return setError("Start and destination must be different.");
    setBusy(true);
    const { data, error } = await supabase.rpc("search_rides", {
      p_origin: Number(o) || null, p_dest: Number(d) || null, p_date: date, p_seats: Number(seats),
      p_origin_label: oLabel, p_destination_label: dLabel,
    });
    if (error) { setBusy(false); return setError("Search failed. Please try again."); }
    const stopsBy = {}, extra = {};
    if (data.length) {
      const ids = data.map((r) => r.ride_id);
      const [{ data: rows, error: stopsError }, { data: rs, error: ridesError }] = await Promise.all([
        supabase.from("ride_stops").select("ride_id, place_id, seq").in("ride_id", ids),
        supabase.from("rides").select(`id, driver_id, vehicle_verified, origin_place_id, destination_place_id, origin_label, destination_label, profiles(${PROFILE_FIELDS})`).in("id", ids),
      ]);
      if (stopsError || ridesError) { setBusy(false); return setError("Could not load routes. Please try again."); }
      (rows ?? []).forEach((s) => (stopsBy[s.ride_id] ||= []).push(s));
      Object.values(stopsBy).forEach((l) => l.sort((x, y) => x.seq - y.seq));
      (rs ?? []).forEach((r) => (extra[r.id] = r));
    }
    const items = data.map((r) => {
      const warns = [];
      const wish = [];
      if (!r.pickup_exact) { warns.push(`Pickup at ${oLabel}: please ask the Host.`); wish.push(`Pickup at ${oLabel}`); }
      if (!r.drop_exact) { warns.push(`Drop-off at ${dLabel}: please ask the Host.`); wish.push(`Drop-off at ${dLabel}`); }
      const x = extra[r.ride_id];
      return { id: r.ride_id, driver_id: x?.driver_id, driver_name: r.driver_name, avatar: x?.profiles?.avatar_url, identity_verified: x?.profiles?.identity_verified,
        rating_avg: x?.profiles?.rating_avg, rating_count: x?.profiles?.rating_count, vehicle_verified: x?.vehicle_verified,
        departs_at: r.departs_at, vehicle_type: r.vehicle_type, seats_available: r.seats_available, fare: r.fuel_contribution_inr,
        pickup_notes: r.pickup_notes, route_note: r.route_note, origin_place_id: x?.origin_place_id, destination_place_id: x?.destination_place_id, origin_label: x?.origin_label, destination_label: x?.destination_label, stops: (stopsBy[r.ride_id] ?? []).map((s) => s.place_id),
        pickup: r.match_pickup, drop: r.match_drop, warns, wish: wish.join(", "), wantSeats: Number(seats) };
    });
    setAdRoute({ p_origin: Number(o) || null, p_destination: Number(d) || null,
      p_origin_label: oLabel, p_destination_label: dLabel });
    setResults(items); setSearchNo((n) => n + 1); setBusy(false);
  }

  function pick(oId, dId) {
    setOrigin(String(oId));
    setDest(String(dId));
    setOriginLabel(places.find(p => p.id === Number(oId))?.name ?? "");
    setDestinationLabel(places.find(p => p.id === Number(dId))?.name ?? "");
    search(null, oId, dId);
  }
  function swap() {
    const tempOrigin = origin;
    const tempDest = dest;
    const tempOriginLabel = originLabel;
    const tempDestLabel = destinationLabel;
    setOrigin(tempDest);
    setDest(tempOrigin);
    setOriginLabel(tempDestLabel);
    setDestinationLabel(tempOriginLabel);
  }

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
        <div className="chips route-shortcuts" style={{ marginBottom: 14 }}>
          {quick.map(([a, b, ai, bi]) => <button key={a + b} onClick={() => pick(ai, bi)}><RideRoute compact names={[a, b]} /></button>)}
        </div>
      )}
      <div className={`stickysearch${compact ? " compact" : ""}`}>
      <form className="card" onSubmit={search}>
        <div className="fromto">
          <div>
            <RideEndpoint
              title="From" landmark={originLabel}
              onPlace={setOrigin}
              onLandmark={setOriginLabel}
              places={places}
              apiKey={import.meta.env.VITE_GOOGLE_PLACES_API_KEY}
              isDestination={false}
            />
          </div>
          <button type="button" className="swap" aria-label="Swap start and destination" onClick={swap}><Icon name="swap" size={20} /></button>
          <div>
            <RideEndpoint
              title="To" landmark={destinationLabel}
              onPlace={setDest}
              onLandmark={setDestinationLabel}
              places={places}
              apiKey={import.meta.env.VITE_GOOGLE_PLACES_API_KEY}
              isDestination={true}
            />
          </div>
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
        <button className="primary cta jrc-gloss" disabled={busy}>{busy ? "Searching…" : "Find rides"}</button>
      </form>
      </div>
      {busy && <Driving />}

      {results && (
        <>
          <div className="sectionhead"><h3>Search results</h3><button className="link" onClick={() => setResults(null)}>Clear</button></div>
          {results.length === 0
            ? <div className="empty"><div className="big">🔍</div>No rides match that search yet.<br />Other upcoming rides are shown below.</div>
            : results.map((r) => <RideCard uid={uid} key={`${searchNo}-${r.id}`} item={r} nm={nm} onOpenProfile={onOpenProfile} feeBlocked={feeBlocked} feeEnabled={feeEnabled} feePaise={feePaise} onFees={onFees} />)}
          {adRoute && <SponsoredAd key={searchNo} route={adRoute} />}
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
        return <div key={r.id}>{head}<RideCard uid={uid} item={r} nm={nm} onOpenProfile={onOpenProfile} feeBlocked={feeBlocked} feeEnabled={feeEnabled} feePaise={feePaise} onFees={onFees} /></div>;
      })}
      {more && <button className="outline" disabled={feedBusy} onClick={() => loadFeed(feed.length)}>{feedBusy ? "Loading…" : "Show more rides"}</button>}
    </div>
  );
}