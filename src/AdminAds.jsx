import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { todayIST } from "./lib/format.js";
import { BANNER_BUCKET, BANNER_LIMIT, BANNER_TYPES, campaignDates, campaignLink } from "./lib/sponsoredAds.js";
import SponsoredAdDashboard from "./SponsoredAdDashboard.jsx";
import "./sponsored-ads.css";

const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const campaignPeriod = ad => `${dateFormatter.format(new Date(ad.starts_at))} – ${dateFormatter.format(new Date(Date.parse(ad.ends_at) - 1))}`;

function campaignStatus(ad) {
  const now = Date.now();
  if (Date.parse(ad.ends_at) <= now) return "Ended";
  if (ad.paused) return "Paused";
  return Date.parse(ad.starts_at) > now ? "Scheduled" : "Live";
}

export default function AdminAds({ places }) {
  const [ads, setAds] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(null);
  const [ctaKind, setCtaKind] = useState("offer");
  const towns = places.filter(place => place.parent_id == null);

  async function load() {
    setLoadError("");
    const { data, error } = await supabase.from("sponsored_ads").select("*").order("created_at", { ascending: false });
    if (error) setLoadError("Could not load sponsored ads. Check that the sponsored ads migration has been applied.");
    else setAds(data);
  }

  useEffect(() => { load(); }, []);

  async function publish(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const fields = new FormData(form);
    const town = towns.find(place => String(place.id) === fields.get("town"));
    const businessName = fields.get("business").trim();
    const offerText = fields.get("offer").trim();
    const schedule = campaignDates(fields.get("starts"), fields.get("ends"));
    const input = fields.get("ctaTarget").trim();
    const target = ctaKind === "whatsapp" ? input.replace(/[+\s()-]/g, "") : input;
    const link = campaignLink(ctaKind, target);
    const file = fields.get("banner");
    const extension = BANNER_TYPES[file?.type];
    if (!town || !businessName) return setError("Choose a town and enter the business name.");
    if (!schedule || Date.parse(schedule.ends_at) <= Date.now()) return setError("Choose a valid date range that has not ended.");
    if (!extension || !file.size || file.size > BANNER_LIMIT) return setError("Choose a JPG, PNG or WebP banner up to 2 MB.");
    if (!link) return setError(ctaKind === "offer" ? "Enter a valid HTTPS offer link." : "Enter a WhatsApp number with its country code.");

    setBusy(true);
    try {
      const storage = supabase.storage.from(BANNER_BUCKET);
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
      const path = `${key}.${extension}`;
      const upload = await storage.upload(path, file, { contentType: file.type, cacheControl: "3600" });
      if (upload.error) throw upload.error;
      const saved = await supabase.from("sponsored_ads").insert({
        town_id: town.id, business_name: businessName, offer_text: offerText, banner_path: path,
        cta_kind: ctaKind, cta_target: ctaKind === "offer" ? link : target, ...schedule,
      });
      if (saved.error) {
        await storage.remove([path]);
        throw saved.error;
      }
      form.reset();
      setCtaKind("offer");
      setMessage("Sponsored ad saved.");
      await load();
    } catch (err) {
      setError(err.message || "Could not save the ad. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePause(ad) {
    if (changing) return;
    setError("");
    setMessage("");
    setChanging(ad.id);
    const { data, error } = await supabase.from("sponsored_ads").update({ paused: !ad.paused })
      .eq("id", ad.id).select("id, paused").single();
    setChanging(null);
    if (error) return setError("Could not update the ad. Please try again.");
    setAds(current => current.map(item => item.id === data.id ? { ...item, paused: data.paused } : item));
  }

  return (
    <section className="sponsored-admin" aria-label="Sponsored ads">
      <SponsoredAdDashboard campaigns={ads} />
      <form className="card" onSubmit={publish}>
        <h2>New sponsored ad</h2>
        <fieldset className="sponsored-fields" disabled={busy}>
          <label>Business name<input name="business" maxLength={80} required /></label>
          <label>Offer details <span className="hint">(optional)</span><textarea name="offer" maxLength={140} rows={2} /></label>
          <label>Town<select name="town" required defaultValue="">
            <option value="" disabled>Choose a town</option>
            {towns.map(town => <option key={town.id} value={town.id}>{town.name}</option>)}
          </select></label>
          <label>Banner <span className="hint">(JPG, PNG or WebP, up to 2 MB)</span>
            <input name="banner" type="file" accept={Object.keys(BANNER_TYPES).join(",")} required />
          </label>
          <div className="two">
            <label>Start date<input name="starts" type="date" defaultValue={todayIST()} required /></label>
            <label>End date<input name="ends" type="date" defaultValue={todayIST()} min={todayIST()} required /></label>
          </div>
          <p className="hint">Dates use India time. The ad runs through the end date.</p>
          <label>Ad button<select value={ctaKind} onChange={event => setCtaKind(event.target.value)}>
            <option value="offer">View offer</option><option value="whatsapp">Contact on WhatsApp</option>
          </select></label>
          <label>{ctaKind === "offer" ? "Offer link" : "WhatsApp number with country code"}
            <input key={ctaKind} name="ctaTarget" type={ctaKind === "offer" ? "url" : "tel"} maxLength={ctaKind === "offer" ? 2048 : 30}
              placeholder={ctaKind === "offer" ? "https://…" : "+91 …"} required />
          </label>
          <button type="submit" className="primary">{busy ? "Saving…" : "Save ad"}</button>
        </fieldset>
      </form>
      {message && <p className="msg ok" role="status">{message}</p>}
      {error && <p className="msg err" role="alert">{error}</p>}
      <div className="sectionhead"><h3>Campaigns</h3><button type="button" className="link" onClick={load}>Refresh</button></div>
      {loadError && <p className="msg err" role="alert">{loadError}</p>}
      {!loadError && !ads && <p className="hint">Loading campaigns…</p>}
      {ads?.length === 0 && <p className="hint">No campaigns yet.</p>}
      {ads?.map(ad => {
        const status = campaignStatus(ad);
        return <article className="card sponsored-campaign" key={ad.id}>
          <div><strong>{ad.business_name}</strong><p className="hint">{places.find(place => place.id === ad.town_id)?.name || "Town unavailable"} · {campaignPeriod(ad)}</p></div>
          <span className="sponsored-label">{status}</span>
          {status !== "Ended" && <button type="button" className="outline" disabled={!!changing} onClick={() => togglePause(ad)}>
            {ad.paused ? "Resume ad" : "Pause ad"}
          </button>}
        </article>;
      })}
    </section>
  );
}
