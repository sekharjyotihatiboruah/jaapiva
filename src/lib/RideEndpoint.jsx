import { useEffect, useId, useRef, useState } from "react";
import { useGooglePlaces } from "./googlePlaces.jsx";

export function RideEndpoint({ title, landmark = "", onPlace, onLandmark, places = [], apiKey = import.meta.env.VITE_GOOGLE_PLACES_API_KEY }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const query = landmark.trim().toLowerCase();
  const { items = [], loading, failed } = useGooglePlaces(apiKey, open ? landmark : "");
  const presets = places.filter(p => p.name.toLowerCase().includes(query)).slice(0, query ? 4 : 8);
  const google = items.filter(s => !presets.some(p => p.name.toLowerCase() === s.name.toLowerCase()));
  const options = [...presets, ...google];
  useEffect(() => {
    if (open && active >= 0) document.getElementById(listId + active)?.scrollIntoView?.({ block: "nearest" });
  }, [active, listId, open]);

  function choose(option) {
    onPlace(option.source === "google" ? "" : String(option.id));
    onLandmark(option.name);
    setActive(-1);
    setOpen(false);
  }
  function edit(value) {
    const exact = places.find(p => p.name.toLowerCase() === value.trim().toLowerCase());
    onPlace(exact ? String(exact.id) : "");
    onLandmark(value);
    setActive(-1);
    setOpen(true);
  }
  function keyDown(e) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive(Math.max(0, Math.min(options.length - 1, active + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (open && e.key === "Enter") {
      e.preventDefault();
      if (options[active]) choose(options[active]);
      else setOpen(false);
    }
  }
  const visible = open && !!(options.length || loading || failed);
  return <div className="endpoint-field" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <label htmlFor={listId + "-input"}>{title}</label>
    <input ref={input} id={listId + "-input"} role="combobox" aria-autocomplete="list" aria-expanded={visible}
      aria-controls={listId} aria-activedescendant={visible && options[active] ? listId + active : undefined}
      value={landmark} onChange={e => edit(e.target.value)} onFocus={() => { setOpen(true); setActive(-1); }} onClick={() => setOpen(true)}
      onKeyDown={keyDown} autoComplete="off" required placeholder="Type a place or stop..." />
    {landmark && <button type="button" className="endpoint-clear" aria-label={'Clear ' + title} onClick={() => { edit(""); input.current?.focus(); }}>✕</button>}
    <div id={listId} role="listbox" hidden={!visible} className="endpoint-options" aria-label={title}
      style={{ display: visible ? "block" : "none", width: "min(280px, 75vw)", right: title === "To" ? 0 : "auto", overflowWrap: "anywhere" }}>
      {options.map((option, index) => <button type="button" role="option" tabIndex={-1}
        id={listId + index} key={(option.source || "local") + option.id}
        aria-selected={active === index} onMouseDown={e => e.preventDefault()} onClick={() => choose(option)}>
        {option.title || option.name}{option.address && <small>{option.address}</small>}
      </button>)}
      {loading && <small role="status" style={{padding: 10}}>Searching Google Maps…</small>}
      {failed && <small role="status" style={{padding: 10}}>Google Maps unavailable. You can still type a place.</small>}
      {google.length > 0 && <div translate="no" style={{position: "sticky", bottom: 0, background: "white",
        color: "#444", padding: "8px 12px", font: "500 13px Arial, sans-serif", textAlign: "right",
        borderTop: "1px solid #ddd"}}>Google Maps</div>}
    </div>
  </div>;
}
