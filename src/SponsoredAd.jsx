import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { bannerUrl, campaignLink } from "./lib/sponsoredAds.js";
import "./sponsored-ads.css";

export default function SponsoredAd({ route }) {
  const [ad, setAd] = useState(null);

  useEffect(() => {
    let disposed = false;
    let expiry;
    let request = 0;
    async function load() {
      const sequence = ++request;
      const { data, error } = await supabase.rpc("find_sponsored_ad", route).maybeSingle();
      if (disposed || sequence !== request) return;
      clearTimeout(expiry);
      const remaining = data ? Date.parse(data.ends_at) - Date.now() : 0;
      setAd(!error && remaining > 0 ? data : null);
      if (remaining > 0 && remaining <= 60000) expiry = setTimeout(() => setAd(null), remaining);
    }
    load();
    const refresh = setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      disposed = true;
      clearInterval(refresh);
      clearTimeout(expiry);
      window.removeEventListener("focus", load);
    };
  }, [route]);

  const href = ad && campaignLink(ad.cta_kind, ad.cta_target);
  if (!ad || !href) return null;

  function recordClick() {
    void supabase.rpc("record_sponsored_ad_click", { p_ad_id: ad.id }).then(() => {}, () => {});
  }

  return (
    <aside className="sponsored-card" aria-label="Sponsored ad">
      <div className="sponsored-copy">
        <span className="sponsored-label">Sponsored</span>
        <h3>{ad.business_name}</h3>
        {ad.offer_text && <p>{ad.offer_text}</p>}
      </div>
      <img className="sponsored-banner" src={bannerUrl(ad.banner_path)} alt="" loading="lazy" decoding="async"
        onError={event => { event.currentTarget.hidden = true; }} key={ad.id} />
      <div className="sponsored-action">
        <a className="outline" href={href} target="_blank" rel="noopener noreferrer"
          onClick={recordClick} onAuxClick={event => { if (event.button === 1) recordClick(); }}>
          {ad.cta_kind === "whatsapp" ? "Contact on WhatsApp" : "View offer"}
        </a>
      </div>
    </aside>
  );
}
