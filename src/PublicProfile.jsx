import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { Avatar, IdBadge, Skeleton, Stars, VehicleBadge } from "./lib/ui.jsx";
import BackButton from "./BackButton.jsx";
import { PrivatePhoto } from "./RidePhotos.jsx";
import { VEHICLES } from "./lib/format.js";
import "./rideProfile.css";

const since = ts => new Date(ts).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

function Modal({ label, onClose, children, zoom }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current, old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    // Escape must not also dismiss the underlying ride sheet.
    const trap = e => { if (e.key === "Escape") e.stopPropagation(); };
    el.addEventListener("keydown", trap);
    return () => { el.removeEventListener("keydown", trap); el.close(); document.body.style.overflow = old; };
  }, []);
  return <dialog className={zoom ? "jp-zoom" : "jp-dialog"} aria-label={label} ref={ref}
    onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => {
      if (e.target !== ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right) onClose();
    }}>{children}</dialog>;
}

export default function PublicProfile({ userId, rideId, image, openImage, onClose }) {
  const currentPhoto = useRef(null);
  const [info, setInfo] = useState(null);
  const [media, setMedia] = useState(null);
  const [attempt, retry] = useState(0);
  const role = rideId ? "Host" : "Traveller";
  useEffect(() => {
    let active = true;
    setInfo(null); setMedia(null); currentPhoto.current = null;
    async function load() {
      const {data:p,error} = await supabase.from("profiles")
        .select("id, display_name, avatar_url, bio, created_at, identity_verified, rating_avg, rating_count")
        .eq("id",userId).maybeSingle();
      if (!active) return;
      if (error || !p) return setInfo(false);
      setInfo({p});
      async function photos() {
        const [pair, car] = await Promise.all([
          p.identity_verified ? supabase.rpc("ride_profile_photo_paths", {p_user:userId}).maybeSingle() : {},
          rideId ? supabase.rpc("ride_vehicle_photo", {p_ride:String(rideId),p_host:userId,p_path:null}).maybeSingle() : {}
        ]);
        if (active) setMedia({pair:pair.data, car:car.data, failed:!!(pair.error || car.error)});
      }
      photos().catch(() => { if (active) setMedia({failed:true}); });
      const b = await supabase.from("reviews").select("id, rating, comment, created_at, reviewer_id")
        .eq("reviewee_id",userId).order("created_at",{ascending:false}).limit(10);
      if (!active) return;
      const ids = [...new Set((b.data || []).map(r => r.reviewer_id))];
      const { data } = ids.length ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id",ids) : {};
      const authors = Object.fromEntries((data || []).map(x => [x.id,x]));
      if (active) setInfo({p, reviews:b.error ? false : (b.data || []).map(r => ({...r,by:authors[r.reviewer_id]}))});
    }
    load().catch(() => { if (active) setInfo(prev => prev?.p ? {...prev,reviews:false} : false); });
    return () => { active = false; };
  }, [userId,rideId,attempt]);
  const {p,reviews} = info || {};
  const {pair,car} = media || {};
  const photos = [
    {id:"portrait",path:pair?.selfie_path,label:"Portrait"},
    {id:"full",path:pair?.full_body_path,label:"Full length"},
    {id:"car",path:car?.photo,label:"Front view"}
  ];
  const selected = photos.find(x => x.id === image);
  const frame = x => <PrivatePhoto key={x.path} path={x.path} label={x.label} onOpen={url => { currentPhoto.current = {id:x.id,url}; openImage(x.id); }} />;
  const again = <button className="link" onClick={() => retry(x => x+1)}>Try again</button>;
  return <Modal label={role+" profile"} onClose={onClose}>
    <div className="jp-body">
      <div className="jp-bar"><BackButton onClick={onClose}/><strong>{role} profile</strong></div>
      {info === false && <p role="alert">Profile unavailable. {again}</p>}
      {!info && info !== false && <Skeleton />}
      {p && <>
        <header className="jp-hero">
          <svg viewBox="0 0 420 130" preserveAspectRatio="none" aria-hidden="true">
            <circle cx="348" cy="56" r="27" fill="#ffda83"/>
            <path d="M0 88 Q61 16 165 84 T330 73 Q385 36 420 52V130H0" fill="#508563"/>
            <path d="M0 70 Q65 46 163 103 T320 91 Q370 62 420 87V130H0" fill="#31674e"/>
            <path d="M0 92 Q80 56 181 115L420 94V130H0" fill="#1a4e3a"/>
            <path d="M-10 108 C84 28 191 161 307 81 L371 38" stroke="#ffde96" strokeWidth="2" strokeDasharray="5 6" fill="none"/>
            <circle cx="371" cy="38" r="6" fill="#fff" stroke="#e6ad43" strokeWidth="3"/>
          </svg>
          <div className="jp-ring jp-shine"><Avatar name={p.display_name} url={p.avatar_url} size={86}/></div>
          <h2>{p.display_name}{p.identity_verified && <IdBadge size={24} />}</h2>
          <div className="jp-stats">
            <span><b>{p.rating_count ? <><em>★</em> {Number(p.rating_avg).toFixed(1)}</> : "New"}</b>Rating</span>
            <span><b>{p.rating_count || 0}</b>Reviews</span>
            <span><b>{since(p.created_at)}</b>Member since</span>
          </div>
        </header>
        {p.bio?.trim() && <section><h3>About me</h3><p className="jp-bio">{p.bio}</p></section>}
        {!media && <p className="hint">Checking available photos…</p>}
        {media?.failed && <p role="alert">Some photos couldn’t load. {again}</p>}
        {pair?.selfie_path && pair?.full_body_path && <section>
          <h3>Profile photos</h3><div className="jp-pair">{frame(photos[0])}{frame(photos[1])}</div>
        </section>}
        {car?.photo && <section>
          <h3>Vehicle for this ride</h3>
          <div className="jp-car">{frame(photos[2])}</div>
          <div className="jp-model"><strong>{[car.colour,car.model || VEHICLES[car.kind]].filter(Boolean).join(" ")}</strong><VehicleBadge/></div>
        </section>}
        <section><h3>{p.rating_count > 10 ? "Latest reviews" : "Reviews"}</h3>
          {reviews === undefined && <p className="hint">Loading reviews…</p>}
          {reviews === false && <p role="alert">Reviews unavailable. {again}</p>}
          {reviews?.length === 0 && <p className="hint">No reviews yet. People can leave a review after a completed ride.</p>}
          {reviews && reviews.map(r => <article className="jp-review" key={r.id}>
            <div className="rtop"><Avatar name={r.by?.display_name} url={r.by?.avatar_url} size={36}/>
              <div className="who"><strong>{r.by?.display_name || "Neighbour"}</strong><small>{since(r.created_at)}</small></div>
              <Stars value={r.rating} size={14}/></div>
            {r.comment && <p>{r.comment}</p>}
          </article>)}
        </section>
        <button className="primary jp-shine" onClick={onClose}>{rideId ? "Back to ride" : "Back to travellers"}</button>
      </>}
    </div>
    {image && <Modal label="Photo viewer" zoom onClose={onClose}>
      <BackButton onClick={onClose}>Back to profile</BackButton>
      {selected?.path && currentPhoto.current?.id === image ?
        <button className="jp-photo" aria-label="Close photo" onClick={onClose}>
          <img src={currentPhoto.current.url} alt={selected.label}/><span>{selected.label}</span>
        </button> : selected?.path ? <PrivatePhoto key={selected.path} path={selected.path} label={selected.label} expanded onOpen={onClose}/> :
        <p>{media ? "Photo unavailable" : "Loading…"}</p>}
    </Modal>}
  </Modal>;
}
