import { useState, useEffect } from "react";
import { supabase } from "./lib/supabase.js";

export function PrivatePhoto({ path, label, onOpen, expanded, onReady }) {
  const [url, setUrl] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true, local;
    setUrl("");
    supabase.storage.from("verification-docs").download(path).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) throw new Error();
      local = URL.createObjectURL(data);
      setUrl(local);
    }).catch(() => { if (active) setUrl(null); });
    return () => { active = false; if (local) URL.revokeObjectURL(local); };
  }, [path, attempt]);
  if (url === null) return <button className="jp-retry" onClick={() => retry(n => n+1)}>Retry {label.toLowerCase()}</button>;
  if (!url) return <span className="jp-wait" role="status">Loading…</span>;
  return <button type="button" className="jp-photo" aria-label={expanded ? "Close " + label : "Enlarge " + label} onClick={() => onOpen(url)}>
    <img src={url} alt={label} onLoad={() => onReady?.(true)} onError={() => { onReady?.(false); setUrl(null); }} />
    <span>{label}</span><i aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/></svg></i>
  </button>;
}

export function VehicleSharing({ vehicle }) {
  const [shared, setShared] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [attempt, retry] = useState(0);
  const path = vehicle.front_photo_path;
  useEffect(() => {
    let active = true;
    setError("");
    supabase.from("ride_photo_consent").select("photo").eq("vehicle_id", vehicle.id).maybeSingle()
      .then(({data,error}) => {
        if (!active) return;
        if (error) setError("Could not check photo sharing.");
        else setShared(data?.photo === path);
      });
    return () => { active = false; };
  }, [vehicle.id, path, attempt]);
  async function change() {
    setBusy(true); setError("");
    try {
      const { error } = await supabase.rpc("set_ride_photo", {p_vehicle:String(vehicle.id),p_photo:shared ? null : path});
      if (error) throw error;
      setShared(!shared); setPreview(false);
    } catch { setError("Could not change photo sharing. Please try again."); }
    finally { setBusy(false); }
  }
  return <div className="jp-share">
    <strong>Ride profile photo · {shared === null ? "Checking…" : shared ? "On" : "Off"}</strong>
    {shared !== null && <>
      <p className="hint">Signed-in users browsing available rides with this vehicle and current requesters can see its front photo, including any visible number plate.</p>
      {preview && <div className="jp-car"><PrivatePhoto path={path} label="Front photo" expanded onReady={setReady} onOpen={() => setPreview(false)} /></div>}
      {!shared && !preview ? <button className="outline" onClick={() => { setReady(false); setPreview(true); }}>Preview before sharing</button> :
        <button className={shared ? "outline" : "primary jp-shine"} disabled={busy || (!shared && !ready)} onClick={change}>
          {busy ? "Saving…" : shared ? "Stop sharing photo" : "Share on ride profiles"}
        </button>}
      {preview && <button className="link" onClick={() => setPreview(false)}>Cancel</button>}
    </>}
    {error && <p role="alert">{error} {shared === null && <button className="link" onClick={() => retry(n => n+1)}>Retry</button>}</p>}
  </div>;
}
