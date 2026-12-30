import BackButton from "./BackButton.jsx";
import { useEffect, useRef, useState } from "react";
import { setSoundsEnabled, soundsEnabled, unlockSounds } from "./lib/sounds.js";
import { disableDevicePush } from "./lib/devicePush.js";
import { supabase } from "./lib/supabase.js";
import { Avatar, IdBadge, Icon, RatingChip } from "./lib/ui.jsx";
import { useConfirm } from "./lib/confirm.jsx";
import { finishDeletion } from "./lib/accountDeletion.js";
import PasswordForm from "./PasswordForm.jsx";
import { useVerification } from "./lib/verify.js";

// Crop to a centred square and shrink, so uploads stay small on slow connections.
async function toSquareJpeg(file, size = 320) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}
const pathOf = (url) => {
  const m = url?.split("/avatars/")[1];
  return m ? decodeURIComponent(m.split("?")[0]) : null;
};

export default function Profile({ uid, onChange, onHelp, onPrivacy, onVerification, onSafety, onClose }) {
  const confirm = useConfirm();
  const ver = useVerification(uid);
  const [p, setP] = useState(null);
  const [soundOn, setSoundOn] = useState(soundsEnabled);
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState(null);
  const [stats, setStats] = useState({ rides: 0, trips: 0 });
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    supabase.from("profiles").select("display_name, avatar_url, bio, created_at, identity_verified, rating_avg, rating_count").eq("id", uid).single()
      .then(({ data }) => { if (data) { setP(data); setName(data.display_name); setBio(data.bio ?? ""); } });
    supabase.rpc("get_my_phone").then(({ data }) => setPhone(data));
    Promise.all([
      supabase.from("rides").select("id", { count: "exact", head: true }).eq("driver_id", uid).neq("status", "cancelled"),
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("passenger_id", uid).eq("status", "accepted"),
    ]).then(([a, b]) => setStats({ rides: a.count ?? 0, trips: b.count ?? 0 }));
  }, [uid]);

  async function dropOld(url) {
    const old = pathOf(url);
    if (old) await supabase.storage.from("avatars").remove([old]).catch(() => {});
  }

  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose a picture.");
    setUploading(true); setError(""); setMsg("");
    try {
      const blob = await toSquareJpeg(file);
      const path = `${uid}/${Date.now()}.jpg`;
      const up = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (up.error) throw up.error;
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
      if (error) throw error;
      await dropOld(p?.avatar_url);
      setP({ ...p, avatar_url: url }); onChange({ avatar: url }); setMsg("Photo updated.");
    } catch {
      setError("Could not upload the photo. Try another picture, or try again in a minute.");
    }
    setUploading(false);
  }

  async function removePhoto() {
    setError(""); setMsg("");
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", uid);
    if (error) return setError("Could not remove the photo.");
    await dropOld(p?.avatar_url);
    setP({ ...p, avatar_url: null }); onChange({ avatar: null });
  }

  async function save(e) {
    e.preventDefault();
    const v = name.trim();
    if (v.length < 2) return setError("Please enter at least 2 letters for your name.");
    setBusy(true); setError(""); setMsg("");
    const { error } = await supabase.from("profiles").update({ display_name: v, bio: bio.trim() || null }).eq("id", uid);
    setBusy(false);
    if (error) return setError("Could not save. Try again.");
    onChange({ name: v }); setMsg("Saved.");
  }

  async function signOut() {
    const ok = await confirm({
      title: "Are you sure you want to sign out?", icon: "👋", confirmLabel: "Sign out",
      message: "Sign back in with your mobile number and password.",
    });
    if (ok) {
      setError("");
      try { await disableDevicePush(); } catch { setError("Could not disconnect this device from notifications. Connect to the internet and try again."); return; }
      const { error } = await supabase.auth.signOut();
      if (error) setError("Could not sign out. Try again.");
    }
  }

  async function remove() {
    const ok = await confirm({
      title: "Delete your account?", danger: true, confirmLabel: "Delete my account", cancelLabel: "Keep my account", requireText: "DELETE",
      message: "This permanently removes your name, photo, phone number, rides, requests, verification documents, vehicles and trusted contacts. Reports that involve you are kept without your name. Once deletion starts, it cannot be undone. Stay online until you are signed out.",
    });
    if (!ok) return;
    setBusy(true); setError("");
    setMsg("");
    try {
      const { data, error: blocked } = await supabase.rpc("jaapiva_delete_begin", { p_uid: uid });
      if (blocked || data !== true) {
        const reason = blocked?.message;
        if (reason === "Admin accounts cannot be deleted here" ||
            reason === "Cancel or finish your rides with Travellers first.") {
          setError(reason);
        } else {
          setError("Deletion could not be confirmed. Reload to check your account before trying again.");
        }
        return;
      }
      try {
        await finishDeletion(supabase, uid);
      } catch {
        // A fresh profile lookup resumes the committed request, even after a lost response.
        window.location.reload();
      }
    } catch {
      setError("Connection interrupted. Reload to check your account before trying again.");
    } finally {
      setBusy(false);
    }
  }

  if (!p) return <div className="skel" />;
  const since = new Date(p.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

  return (
    <div>
      <div className="pbanner" />
      <div className="card pcard">
        <div className="pavatar">
          <Avatar name={p.display_name} url={p.avatar_url} size={104} />
          <button className="cam" aria-label="Change photo" onClick={() => fileRef.current.click()} disabled={uploading || busy}>
            <Icon name="camera" size={18} />
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
        </div>
        <h2 className="pname">{p.display_name}</h2>
        <div className="badges center">
          <span className="pill ok"><Icon name="check" size={14} /> Phone verified</span>
          {p.identity_verified && <IdBadge />}
          <RatingChip avg={p.rating_avg} count={p.rating_count} />
        </div>
        {uploading && <p className="hint center">Uploading photo…</p>}
        {p.avatar_url && <button className="link subtle center" disabled={busy || uploading} onClick={removePhoto}>Remove photo</button>}
        {p.bio && <p className="center sub">{p.bio}</p>}

        <div className="stats">
          <div className="stat"><b>{stats.rides}</b><span>Rides offered</span></div>
          <div className="stat"><b>{stats.trips}</b><span>Trips joined</span></div>
          <div className="stat"><b>{since}</b><span>Member since</span></div>
        </div>

        <form onSubmit={save} className="reqbox">
          <label>Name shown to others
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </label>
          <label>About you (optional)
            <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={140} placeholder="e.g. Daily commuter, Lengeri to Moran" />
          </label>
          <button className="primary" disabled={busy}>Save changes</button>
        </form>
        <p className="hint">Mobile number: {phone ? `+${phone}` : "not available"}. Jaapiva does not share your number with ride partners. Your photo, name, bio and rating can be seen by other signed-in users.</p>
        {msg && <p className="msg ok" role="status">{msg}</p>}
        {error && <p className="msg err" role="alert">{error}</p>}
      </div>

      <div className="card">
        <button className="listrow" onClick={onVerification}>
          <span className="lrow"><Icon name="shieldcheck" size={20} /> Verification Centre
            <small>{ver.loading ? "…" : `${ver.done} of ${ver.total} steps complete`}</small></span>
          <Icon name="chevron" size={18} />
        </button>
        <button className="listrow" onClick={onSafety}>
          <span className="lrow"><Icon name="alert" size={20} /> Safety Centre<small>Emergency 112 and trusted contacts</small></span>
          <Icon name="chevron" size={18} />
        </button>
        <button className="listrow" aria-pressed={soundOn} onClick={() => {
          setSoundsEnabled(!soundOn);
          setSoundOn(!soundOn);
          if (!soundOn) unlockSounds();
        }}>App sounds <span>{soundOn ? "On" : "Off"}</span></button>
        <button className="listrow" onClick={onHelp}>Help and rules <Icon name="chevron" size={18} /></button>
        <button className="listrow" onClick={onPrivacy}>Privacy and terms <Icon name="chevron" size={18} /></button>
      </div>
      {showPassword ? <PasswordForm onCancel={() => setShowPassword(false)} onSaved={() => {
        setShowPassword(false);
        setError("");
        setMsg("Password saved.");
      }} /> : <button className="outline" onClick={() => setShowPassword(true)}>Set or change password</button>}
      <button className="outline" onClick={signOut}>Sign out</button>
      <button className="link danger" onClick={remove} disabled={busy || uploading}>Delete my account</button>
      <BackButton onClick={onClose} />
    </div>
  );
}
