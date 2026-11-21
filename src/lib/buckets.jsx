import { useEffect, useState } from "react";

// The five sections, in display order. "past" means finished, or never started and the departure time has gone.
export const BUCKETS = [
  { key: "open", label: "Open", hint: "Available for booking" },
  { key: "ongoing", label: "Ongoing", hint: "Currently in progress" },
  { key: "past", label: "Past", hint: "Completed rides" },
  { key: "full", label: "Full", hint: "All seats booked" },
  { key: "cancelled", label: "Cancelled", hint: "Cancelled rides" },
];

// Which section a ride (as its host sees it) belongs to. It is worked out from the live status, so a ride moves by itself.
export function rideBucket(r) {
  if (r.status === "cancelled") return "cancelled";
  if (r.status === "started") return "ongoing";
  if (r.status === "completed") return "past";
  if (new Date(r.departs_at) < new Date()) return "past";
  return r.status === "full" ? "full" : "open";
}

// Which section a trip (a Dost's request) belongs to.
export function tripBucket(t) {
  if (t.status === "cancelled" || t.status === "rejected") return "cancelled";
  const r = t.rides;
  if (!r) return "past";
  if (r.status === "cancelled") return "cancelled";
  if (r.status === "started") return t.status === "accepted" ? "ongoing" : "past";
  if (r.status === "completed") return "past";
  if (new Date(r.departs_at) < new Date()) return "past";
  return r.status === "full" ? "full" : "open";
}

// Sorting, counting, remembering the chosen tab. Re-checks every minute so rides whose time has passed move on their own.
export function useStatusTabs(storeKey, items, bucketOf, whenOf) {
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60000); return () => clearInterval(t); }, []);
  const [picked, setPicked] = useState(() => { try { return sessionStorage.getItem(storeKey); } catch { return null; } });

  const tagged = (items ?? []).map((it) => ({ it, b: bucketOf(it) }));
  const counts = Object.fromEntries(BUCKETS.map((x) => [x.key, tagged.filter((t) => t.b === x.key).length]));
  const auto = ["ongoing", "open", "full", "past", "cancelled"].find((k) => counts[k] > 0) ?? "open";
  const tab = picked ?? auto;
  const select = (k) => { setPicked(k); try { sessionStorage.setItem(storeKey, k); } catch { /* storage unavailable */ } };

  const dir = tab === "past" || tab === "cancelled" ? -1 : 1;      // upcoming: soonest first. past and cancelled: newest first
  const shown = tagged.filter((t) => t.b === tab)
    .sort((a, b) => dir * (new Date(whenOf(a.it)) - new Date(whenOf(b.it))));
  return { tab, select, counts, shown, total: tagged.length };
}

export function StatusTabs({ counts, tab, onSelect }) {
  const current = BUCKETS.find((b) => b.key === tab);
  return (
    <div className="stabs-wrap">
      <div className="stabs noswipe" role="tablist" aria-label="Filter by status">
        {BUCKETS.map((b) => (
          <button key={b.key} role="tab" aria-selected={tab === b.key} className="stab" onClick={() => onSelect(b.key)}
            style={{ "--c": `var(--st-${b.key})`, "--bgc": `var(--st-${b.key}-bg)` }}>
            <i aria-hidden="true" />{b.label}<span className="n">{counts[b.key]}</span>
          </button>
        ))}
      </div>
      <p className="hint stabs-hint" style={{ "--c": `var(--st-${tab})` }}>{current.hint}</p>
    </div>
  );
}

export function TabEmpty({ tab, kind }) {
  const rides = {
    open: ["🟢", "No open rides", "Rides you post that still have free seats appear here."],
    ongoing: ["🔵", "No ride in progress", "A ride shows here once you start it."],
    past: ["🏁", "No past rides yet", "Completed rides, and rides that left without starting, are kept here."],
    full: ["🟠", "No full rides", "Rides with every seat booked appear here."],
    cancelled: ["🔴", "No cancelled rides", "Rides you cancel are kept here."],
  };
  const trips = {
    open: ["🟢", "No open trips", "Requests you have sent for upcoming rides appear here."],
    ongoing: ["🔵", "No trip in progress", "A trip shows here once the Host starts the ride."],
    past: ["🏁", "No past trips yet", "Completed trips are kept here."],
    full: ["🟠", "No trips on full rides", "Trips on rides with every seat booked appear here."],
    cancelled: ["🔴", "No cancelled trips", "Cancelled and declined requests are kept here."],
  };
  const [icon, title, text] = (kind === "trips" ? trips : rides)[tab];
  return <div className="empty"><div className="big">{icon}</div><strong>{title}</strong><br />{text}</div>;
}
