import { useCallback, useEffect, useRef, useState } from "react";

const fullScreenSheet = {
  position: "fixed",
  inset: 0,
  width: "100%",
  height: "100%",
  minHeight: 0,
  maxHeight: "none",
  maxWidth: "none",
  borderRadius: 0,
};

// Bottom sheet. Close by tapping outside, pressing Esc, or pulling down while scrolled to the top.
export default function Sheet({ onClose, label, tall, fullScreen, children }) {
  const sheet = useRef(null);
  const body = useRef(null);
  const [closing, setClosing] = useState(false);

  const close = useCallback(() => {
    if (sheet.current) { sheet.current.style.transition = ""; sheet.current.style.transform = ""; }
    setClosing(true);
    setTimeout(onClose, 230);
  }, [onClose]);

  useEffect(() => {
    const key = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [close]);

  useEffect(() => {
    const el = sheet.current;
    let y0 = null, dy = 0, active = false, t0 = 0;
    const start = (e) => { y0 = e.touches[0].clientY; dy = 0; active = false; t0 = Date.now(); };
    const move = (e) => {
      if (y0 == null) return;
      const d = e.touches[0].clientY - y0;
      if (!active) {
        if (d > 8 && body.current.scrollTop <= 0) { active = true; el.style.transition = "none"; }
        else if (d < -8) { y0 = null; return; }
        else return;
      }
      e.preventDefault();
      dy = Math.max(0, d);
      el.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (y0 == null) return;
      y0 = null;
      if (!active) return;
      active = false;
      const v = dy / Math.max(Date.now() - t0, 1);
      if (dy > 110 || v > 0.6) return close();
      el.style.transition = "transform .2s ease";
      el.style.transform = "";
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end);
    };
  }, [close]);

  return (
    <div className={`sheet-wrap${closing ? " closing" : ""}`}>
      <div className="sheet-overlay" onClick={close} />
      <div className={`sheet${tall ? " tall" : ""}`} ref={sheet} role="dialog" aria-modal="true" aria-label={label}
        style={fullScreen ? fullScreenSheet : undefined}>
        <div className="sheet-grab" aria-hidden="true"
          style={fullScreen ? { paddingTop: "calc(10px + env(safe-area-inset-top, 0px))" } : undefined}><span /></div>
        <div className="sheet-body" ref={body} style={fullScreen ? { minHeight: 0 } : undefined}>
          {typeof children === "function" ? children(close) : children}
        </div>
      </div>
    </div>
  );
}
