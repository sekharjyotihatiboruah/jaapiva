import BackButton from "./BackButton.jsx";
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import PasswordInput from "./PasswordInput.jsx";
import Privacy from "./Privacy.jsx";
import { Hero, Wordmark } from "./lib/ui.jsx";
import { passwordError, passwordHint } from "./PasswordForm.jsx";

function toE164(input) {
  const digits = input.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? "+91" + digits : null;
}

export default function Login({ setRecovering }) {
  const [mode, setMode] = useState("signup");
  const [step, setStep] = useState("details");
  const [number, setNumber] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [agree, setAgree] = useState(false);
  const phone = toE164(number);
  const signup = mode === "signup";
  const recovery = mode === "recovery";

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function changeMode(next) {
    setMode(next);
    setStep("details");
    setPassword("");
    setCode("");
    setError("");
  }

  async function submitDetails(event) {
    event.preventDefault();
    if (!phone) return setError("Enter a valid 10-digit mobile number.");
    const validationError = signup ? passwordError(password) : "";
    if (validationError) return setError(validationError);
    if (signup && !agree) return;
    setBusy(true);
    setError("");
    try {
      if (!signup && !recovery) {
        const { error } = await supabase.auth.signInWithPassword({ phone, password });
        if (error) setError("Could not sign in. Check your mobile number and password, or use Forgot password.");
        return;
      }
      const { error } = signup
        ? await supabase.auth.signUp({ phone, password })
        : await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
      if (error) throw error;
      setPassword("");
      setStep("code");
      setWait(60);
    } catch (error) {
      if (signup && error?.code === "weak_password") {
        setError("Choose a longer or less common password and try again.");
        return;
      }
      setError(signup
        ? "Could not send a verification code. If you already have an account, sign in or use Forgot password."
        : "Could not send a recovery code. Check the mobile number or try again later.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError("");
    try {
      const { error } = signup
        ? await supabase.auth.resend({ phone, type: "sms" })
        : await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
      if (error) throw error;
      setWait(60);
    } catch {
      setError("Could not resend the code. Please try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    if (recovery) setRecovering(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
      if (error || !data.session) throw error || new Error("Missing session");
    } catch {
      if (recovery) setRecovering(false);
      setError("That code is wrong or has expired.");
    } finally {
      setBusy(false);
    }
  }

  if (showPrivacy) return <main className="shell"><Privacy onClose={() => setShowPrivacy(false)} /></main>;

  return (
    <main className="shell">
      <Hero title={<Wordmark transparent />} text="Find a ride or offer a seat to someone headed your way." />
      {step === "details" ? (
        <form className="card" onSubmit={submitDetails}>
          {!recovery && <div className="auth-tabs" role="group" aria-label="Account access">
            <button type="button" aria-pressed={signup} disabled={busy} onClick={() => changeMode("signup")}>Create an account</button>
            <button type="button" aria-pressed={!signup} disabled={busy} onClick={() => changeMode("signin")}>Log in</button>
          </div>}
          <h2>{signup ? "Create your account" : recovery ? "Reset your password" : "Log in"}</h2>
          <label>Mobile number
            <div className="phone-row">
              <span className="prefix">+91</span>
              <input value={number} onChange={(e) => setNumber(e.target.value)}
                type="tel" autoComplete="username" placeholder="98xxxxxxxx" maxLength={14} autoFocus required />
            </div>
          </label>
          {recovery ? <p className="hint">We’ll text you a code. Existing OTP users can use it to set their first password.</p> : (
            <label>{signup ? "Create a password" : "Password"}
              <PasswordInput key={mode} value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={signup ? "new-password" : "current-password"} required />
            </label>
          )}
          {signup && <>
            <p className="hint">{passwordHint} We’ll text you a code to verify your number.</p>
            <label className="agree">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
              <span>I have read the <button type="button" className="link" onClick={() => setShowPrivacy(true)}>privacy notice and terms</button> and I agree.</span>
            </label>
          </>}
          {error && <p className="msg err" role="alert">{error}</p>}
          <button className="primary" disabled={busy || (signup && !agree)}>{busy ? "Please wait…" : signup || recovery ? "Send verification code" : "Log in"}</button>
          <div className="row">
            {mode === "signin" ? <>
              <button type="button" className="link" disabled={busy} onClick={() => changeMode("recovery")}>Forgot password?</button>
            </> : recovery ? (
              <BackButton disabled={busy} onClick={() => changeMode("signin")}>Back to log in</BackButton>
            ) : (
              <button type="button" className="link" disabled={busy} onClick={() => changeMode("signin")}>Already have an account? Log in</button>
            )}
          </div>
        </form>
      ) : (
        <form className="card" onSubmit={verify}>
          <label>Code sent to +91 {phone.slice(3)}
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} inputMode="numeric"
              autoComplete="one-time-code" placeholder="6-digit code" maxLength={6} autoFocus />
          </label>
          {error && <p className="msg err" role="alert">{error}</p>}
          <button className="primary" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Verify code"}</button>
          <div className="row">
            <button type="button" className="link" disabled={wait > 0 || busy} onClick={resend}>
              {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
            </button>
            <button type="button" className="link" disabled={busy} onClick={() => changeMode(mode)}>Change number</button>
          </div>
        </form>
      )}
    </main>
  );
}
