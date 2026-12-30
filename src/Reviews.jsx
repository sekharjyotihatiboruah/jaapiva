import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Avatar, StarInput, Stars } from "./lib/ui.jsx";

function ReviewBox({ rideId, person, name, avatar, mine, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (mine) {
    return (
      <div className="rbox done">
        <div className="rtop"><Avatar name={name} url={avatar} size={38} /><div className="who"><strong>{name}</strong><span className="sub">Your review</span></div><Stars value={mine.rating} /></div>
        {mine.comment && <p className="quote">“{mine.comment}”</p>}
      </div>
    );
  }

  async function send(e) {
    e.preventDefault();
    if (!rating) return setError("Tap a star to rate.");
    setBusy(true); setError("");
    const { error } = await supabase.rpc("submit_review", { p_ride: rideId, p_reviewee: person, p_rating: rating, p_comment: comment });
    setBusy(false);
    if (error) return setError(error.message);
    onDone();
  }

  return (
    <form className="rbox" onSubmit={send}>
      <div className="rtop"><Avatar name={name} url={avatar} size={38} /><div className="who"><strong>Rate {name}</strong><span className="sub">Tap a star</span></div></div>
      <StarInput value={rating} onChange={setRating} label={`Rating for ${name}`} />
      <textarea rows="2" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment (optional)" aria-label="Written review, optional" />
      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Sending…" : "Submit review"}</button>
    </form>
  );
}

// Shown on a COMPLETED ride: the host rates each accepted rider, and an accepted rider rates the host.
export default function RideReviews({ ride, uid, people, onChanged }) {
  const [mine, setMine] = useState(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from("reviews").select("reviewee_id, rating, comment").eq("ride_id", ride.id).eq("reviewer_id", uid);
    setMine(Object.fromEntries((data ?? []).map((r) => [r.reviewee_id, r])));
  }, [ride.id, uid]);
  useEffect(() => { load(); }, [load]);

  const isHost = ride.driver_id === uid;
  const accepted = ride.bookings.filter((b) => b.status === "accepted");
  const targets = isHost
    ? accepted.map((b) => ({ id: b.passenger_id, name: people[b.passenger_id]?.display_name ?? "Traveller", avatar: people[b.passenger_id]?.avatar_url }))
    : accepted.some((b) => b.passenger_id === uid) ? [{ id: ride.driver_id, name: ride.profiles?.display_name ?? "Host", avatar: ride.profiles?.avatar_url }] : [];
  if (ride.status !== "completed" || targets.length === 0 || !mine) return null;

  return (
    <section className="reviews">
      <h3>{isHost ? "Rate your Travellers" : "How was your ride?"}</h3>
      {targets.map((t) => (
        <ReviewBox key={t.id} rideId={ride.id} person={t.id} name={t.name} avatar={t.avatar} mine={mine[t.id]} onDone={() => { load(); onChanged?.(); }} />
      ))}
    </section>
  );
}
