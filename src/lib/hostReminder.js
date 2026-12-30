import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";

// Read the same authoritative ride/booking rows as MyRides. No local acceptance flags.
export function useHostReminder(uid, trigger) {
  const [ride, setRide] = useState(null);
  const [clock, setClock] = useState(Date.now());
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    const { data, error } = await supabase.from("rides")
      .select("id, status, departs_at, origin_place_id, destination_place_id, origin_label, destination_label, bookings(id,status,seats_requested)")
      .eq("driver_id", uid).in("status", ["open", "full", "started"]).order("departs_at", { ascending: true });
    if (request !== sequence.current || error) return;
    const confirmed = (data || []).filter(r => r.status === "started" || r.bookings?.some(b => b.status === "accepted"));
    const now = Date.now();
    setClock(now);
    setRide(confirmed.find(r => r.status === "started") || confirmed.find(r => Date.parse(r.departs_at) >= now) || confirmed.at(-1) || null);
  }, [uid]);
  useEffect(() => { load(); }, [load, trigger]);
  useEffect(() => {
    const timer = setInterval(load, 30000);
    const wake = () => { if (document.visibilityState === "visible") load(); };
    const channel = supabase.channel(`host-reminder-${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rides", filter: `driver_id=eq.${uid}` }, load).subscribe();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", load);
    return () => { sequence.current++; clearInterval(timer); supabase.removeChannel(channel); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", load); };
  }, [uid, load]);
  return { ride, load, clock, clear: () => { sequence.current++; setRide(null); } };
}
