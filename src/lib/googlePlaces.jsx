import { useEffect, useState } from "react";

let loading;
function loadPlaces(key) {
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary("places");
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const callback = "__jaapivaPlacesReady";
      const timer = setTimeout(fail, 15000);
      function fail() {
        clearTimeout(timer);
        script.remove();
        delete window[callback];
        reject(new Error("Maps could not load"));
      }
      window[callback] = () => {
        clearTimeout(timer);
        delete window[callback];
        resolve();
      };
      script.async = true;
      script.onerror = fail;
      script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({
        key, loading: "async", callback, v: "quarterly", libraries: "places", region: "IN", language: "en"
      });
      document.head.appendChild(script);
    }).catch(error => { loading = undefined; throw error; });
  }
  return loading.then(() => window.google.maps.importLibrary("places"));
}

export function useGooglePlaces(apiKey, input) {
  const [result, setResult] = useState(null);
  const key = apiKey?.trim();
  const query = input.trim();
  const enabled = !!key && query.length >= 3;
  useEffect(() => {
    setResult(null);
    if (!enabled) return;
    let current = true;
    const timeout = setTimeout(() => {
      current = false;
      setResult({ query, failed: true });
    }, 10000);
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion } = await loadPlaces(key);
        if (!current) return;
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query, language: "en", region: "in", includedRegionCodes: ["in"],
          locationBias: { center: { lat: 27.3667, lng: 94.85 }, radius: 50000 }
        });
        if (!current) return;
        const items = suggestions.map(s => s.placePrediction).filter(p => p?.placeId && p.text?.text)
          .map(p => ({
            source: "google", id: p.placeId, name: p.text.text,
            title: p.mainText?.text || p.text.text,
            address: p.mainText?.text ? p.secondaryText?.text : ""
          }));
        setResult({ query, items });
      } catch (error) {
        if (current) {
          console.warn("Jaapiva Places unavailable", error?.code || error?.name);
          setResult({ query, failed: true });
        }
      } finally { clearTimeout(timeout); }
    }, 400);
    return () => { current = false; clearTimeout(timer); clearTimeout(timeout); };
  }, [enabled, query, key]);
  if (!enabled) return {};
  return result?.query === query ? result : { loading: true };
}
