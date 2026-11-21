import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import Sheet from "./Sheet.jsx";
import { Avatar, IdBadge, RatingChip, Skeleton, Stars } from "./lib/ui.jsx";

const since = (ts) => new Date(ts).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

// Another person's profile: photo, badges, rating and the reviews written about them.
export default function PublicProfile({ userId, onClose }) {
  const [p, setP] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const [a, b] = await Promise.all([
        supabase.from("profiles").select("id, display_name, avatar_url, bio, created_at, identity_verified, rating_avg, rating_count").eq("id", userId).maybeSingle(),
        supabase.from("reviews").select("id, rating, comment, created_at, reviewer_id").eq("reviewee_id", userId).order("created_at", { ascending: false }).limit(10),
      ]);
      if (a.error || !a.data) return setError("This profile is not available.");
      const ids = [...new Set((b.data ?? []).map((r) => r.reviewer_id))];
      let names = {};
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("id, display_name, avatar_url").in("id", ids);
        names = Object.fromEntries((data ?? []).map((x) => [x.id, x]));
      }
      setReviews((b.data ?? []).map((r) => ({ ...r, by: names[r.reviewer_id] })));
      setP(a.data);
    })();
  }, [userId]);

  return (
    <Sheet tall label="Profile" onClose={onClose}>
      {(close) => (
        <div className="details pubprofile">
          {error && <p className="msg err" role="alert">{error}</p>}
          {!p && !error && <Skeleton />}
          {p && (
            <>
              <div className="pubhead">
                <Avatar name={p.display_name} url={p.avatar_url} size={84} />
                <h2>{p.display_name}</h2>
                <div className="badges">{p.identity_verified && <IdBadge />}<RatingChip avg={p.rating_avg} count={p.rating_count} /></div>
                {p.bio && <p className="sub">{p.bio}</p>}
                <p className="hint">Member since {since(p.created_at)}</p>
              </div>
              <h3>Reviews{p.rating_count ? ` (${p.rating_count})` : ""}</h3>
              {reviews.length === 0 && <p className="hint">No reviews yet. Reviews appear after a completed ride.</p>}
              {reviews.map((r) => (
                <div className="rbox done" key={r.id}>
                  <div className="rtop"><Avatar name={r.by?.display_name} url={r.by?.avatar_url} size={34} />
                    <div className="who"><strong>{r.by?.display_name ?? "Neighbour"}</strong><span className="sub">{new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span></div>
                    <Stars value={r.rating} /></div>
                  {r.comment && <p className="quote">“{r.comment}”</p>}
                </div>
              ))}
            </>
          )}
          <button className="outline" onClick={close}>Close</button>
        </div>
      )}
    </Sheet>
  );
}
