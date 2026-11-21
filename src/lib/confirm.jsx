import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const Ctx = createContext(() => Promise.resolve(false));

// const confirm = useConfirm();
// if (!(await confirm({ title, message, confirmLabel, danger, requireText }))) return;
// With ask: { label, min } the dialog also collects a written reason and resolves to that text instead of true.
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }) {
  const [dlg, setDlg] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setDlg({ ...opts, resolve })), []);
  const done = (result) => { dlg.resolve(result); setDlg(null); };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {dlg && <Dialog dlg={dlg} done={done} />}
    </Ctx.Provider>
  );
}

function Dialog({ dlg, done }) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const cancelBtn = useRef(null);
  useEffect(() => {
    cancelBtn.current?.focus();                       // the safe choice has the focus
    const key = (e) => e.key === "Escape" && done(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  const need = dlg.requireText;
  const ask = dlg.ask;
  const ok = (!need || typed.trim().toUpperCase() === need.toUpperCase()) && (!ask || reason.trim().length >= (ask.min ?? 3));
  return (
    <div className="dialog-wrap" onClick={() => done(false)}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-m" onClick={(e) => e.stopPropagation()}>
        <div className={`dialog-icon${dlg.danger ? " danger" : ""}`} aria-hidden="true">{dlg.icon ?? (dlg.danger ? "⚠️" : "🚗")}</div>
        <h2 id="dlg-t">{dlg.title}</h2>
        <p id="dlg-m">{dlg.message}</p>
        {need && (
          <label>Type {need} to continue
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" />
          </label>
        )}
        {ask && (
          <label>{ask.label}
            <textarea rows="3" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={ask.placeholder} />
          </label>
        )}
        <div className="dialog-btns">
          <button ref={cancelBtn} className="outline" onClick={() => done(false)}>{dlg.cancelLabel ?? "Cancel"}</button>
          <button className={dlg.danger ? "btn-danger" : "primary"} disabled={!ok} onClick={() => done(ask ? reason.trim() : true)}>{dlg.confirmLabel ?? "Confirm"}</button>
        </div>
      </div>
    </div>
  );
}
