import { useEffect, useRef } from "react";

export function startDeadline(ride) {
  if (!["open", "full"].includes(ride?.status)) return Infinity;
  const time = Date.parse(ride.departs_at);
  return Number.isFinite(time) ? time + 3600000 : Infinity;
}

// Refresh when a deadline passes. Only server status can confirm cancellation,
// since another device might already have started the ride.
export function useDeadlineRefresh(rides, reload) {
  const latest = useRef(reload);
  useEffect(() => { latest.current = reload; }, [reload]);
  const next = (rides || []).reduce((min, r) => Math.min(min, startDeadline(r)), Infinity);
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    let timer, disposed = false, busy = false;
    function schedule() {
      clearTimeout(timer);
      const delay = next - Date.now();
      timer = setTimeout(refresh, delay > 0 ? Math.min(delay + 500, 86400000) : 15000);
    }
    async function refresh() {
      if (disposed || busy) return;
      if (Date.now() < next || document.hidden || navigator.onLine === false) return schedule();
      busy = true;
      try { await latest.current(); }
      finally { busy = false; if (!disposed) schedule(); }
    }
    schedule();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [next]);
}
