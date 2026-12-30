import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./RequestPanel.css";

export default function RequestPanel({ title, onClose, sending, children, footer, stage }) {
  const ref = useRef(null);
  const content = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const old = document.body.style.overflow;
    const viewport = window.visualViewport;
    const resize = () => {
      if (!viewport || viewport.scale !== 1) return;
      dialog.style.height = viewport.height + "px";
      dialog.style.top = viewport.offsetTop + "px";
      if (dialog.contains(document.activeElement) && document.activeElement.matches("input,textarea,select")) {
        document.activeElement.scrollIntoView({ block: "nearest" });
      }
    };
    document.body.style.overflow = "hidden";
    dialog.showModal();
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      dialog.close();
      document.body.style.overflow = old;
    };
  }, []);
  useLayoutEffect(() => { content.current.scrollTop = 0; }, [stage]);
  return createPortal(
    <dialog ref={ref} className="jr-panel" aria-label={title}
      onCancel={e => { e.preventDefault(); if (!sending) onClose(); }}
      onClick={e => { if (e.target === ref.current && !sending) onClose(); }}>
      <div className="jr-sheet">
        <header><h2>{title}</h2>
          <button type="button" aria-label="Close" disabled={sending} onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </header>
        <div className="jr-content" ref={content}>{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>, document.body
  );
}
