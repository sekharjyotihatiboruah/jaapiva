import { useCallback, useEffect, useRef, useState } from "react";
import { playSound } from "./sounds.js";
import { supabase } from "./supabase.js";

// Notifications for the signed-in person. Live through Supabase Realtime, with a slow poll and refresh-on-focus as a safety net.
export function useNotifications(uid) {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [popupId, setPopupId] = useState(null);
  const seen = useRef(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    const { data, error } = await supabase.from("notifications")
      .select("id, type, booking_id, ride_id, actor_id, data, read_at, created_at, bookings(status, seats_requested)")
      .eq("user_id", uid).is("cleared_at", null).order("created_at", { ascending: false }).limit(50);
    if (current !== request.current) return;
    setLoaded(true);
    if (error) return setError("Could not load notifications.");
    setError("");
    const first = seen.current === null;
    const fresh = data.filter((n) => !n.read_at && (first || !seen.current.has(n.id)));
    if (fresh.length) {
      setPopupId(fresh[0].id);
      if (!first) playSound(fresh[0].type);
    }
    seen.current = new Set(data.map((n) => n.id));
    setItems(data);
  }, [uid]);

  useEffect(() => {
    load();
    const channel = supabase.channel(`notifications-${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, () => load())
      .subscribe();
    const poll = setInterval(load, 45000);
    const wake = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", load);
    return () => {
      request.current++;
      supabase.removeChannel(channel); clearInterval(poll);
      document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", load);
    };
  }, [uid, load]);

  const markRead = useCallback(async (ids) => {
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => (!ids || ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)));
    await supabase.rpc("mark_notifications_read", { p_ids: ids ?? null });
  }, []);

  const [clearing, setClearing] = useState(false);
  const clearAll = useCallback(async (through) => {
    setClearing(true);
    try {
      const { error } = await supabase.rpc("clear_my_notifications", { p_through: through });
      if (error) throw error;
      // Invalidate any list fetched before the update committed.
      request.current++;
      setItems((list) => list.filter((n) => n.created_at > through));
      await load();
    } finally {
      setClearing(false);
    }
  }, [load]);

  const unread = items.filter((n) => !n.read_at).length;
  const popup = items.find((n) => n.id === popupId && !n.read_at) ?? null;
  return { items, unread, loaded, error, reload: load, markRead, clearAll, clearing, popup, dismissPopup: () => setPopupId(null) };
}

// The one ride this person is travelling on right now (started, not finished), or null.
export function useActiveRide(uid, trigger) {
  const [ride, setRide] = useState(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_active_ride");
    if (!error) setRide(data?.[0] ?? null);
  }, [uid]);
  useEffect(() => {
    load();
    const poll = setInterval(load, 60000);
    const wake = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(poll); document.removeEventListener("visibilitychange", wake); };
  }, [load, trigger]);
  return [ride, load];
}
