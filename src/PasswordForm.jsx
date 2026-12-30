import { useState } from "react";
import PasswordInput from "./PasswordInput.jsx";
import { supabase } from "./lib/supabase.js";

export const passwordHint = "Use at least 8 characters. Numbers and symbols are optional.";

export function passwordError(value) {
  if ([...value].length < 8 || !value.trim()) return "Enter a password with at least 8 characters.";
  if (new TextEncoder().encode(value).length > 72) return "Choose a shorter password.";
  return "";
}

export default function PasswordForm({ onSaved, onCancel, cancelLabel = "Cancel" }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    const validationError = passwordError(password);
    if (validationError) return setError(validationError);
    if (password !== confirmation) return setError("The passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      onSaved();
    } catch (error) {
      setError(error.message || "Could not save your password. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={save}>
      <h2>Set a password</h2>
      <label>New password
        <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required maxLength={72} />
      </label>
      <p className="hint">{passwordHint}</p>
      <label>Confirm password
        <PasswordInput autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required maxLength={72} />
      </label>
      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
      <button type="button" className="link" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
    </form>
  );
}
