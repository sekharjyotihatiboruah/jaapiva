import { useEffect, useState } from "react";
import { supabase, isConfigured } from "./lib/supabase.js";
import Login from "./Login.jsx";
import PasswordForm from "./PasswordForm.jsx";
import Home from "./Home.jsx";
import SharedTrip from "./SharedTrip.jsx";
import { SplashRide, Wordmark } from "./lib/ui.jsx";

const RECOVERY_KEY = "jaapiva-password-recovery";

function Main() {
  const [session, setSession] = useState(undefined); // undefined = still loading
const [minSplashElapsed, setMinSplashElapsed] = useState(false);
const [splashDone, setSplashDone] = useState(false);

const canFadeSplash = minSplashElapsed && session !== undefined;

useEffect(() => {
  const timer = setTimeout(() => {
    setMinSplashElapsed(true);
  }, 3000);

  return () => clearTimeout(timer);
}, []);

useEffect(() => {
  if (!canFadeSplash) return;

  const timer = setTimeout(() => {
    setSplashDone(true);
  }, 500);

  return () => clearTimeout(timer);
}, [canFadeSplash]);
  const [recovering, setRecoveringState] = useState(() => {
    try { return sessionStorage.getItem(RECOVERY_KEY) === "pending"; }
    catch { return false; }
  });

  function setRecovering(pending) {
    setRecoveringState(pending);
    try {
      if (pending) sessionStorage.setItem(RECOVERY_KEY, "pending");
      else sessionStorage.removeItem(RECOVERY_KEY);
    } catch { /* storage unavailable */ }
  }

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !s)) setRecovering(false);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isConfigured)
    return <main className="shell"><h1><Wordmark /></h1><p className="msg err">Supabase is not configured.</p></main>;
  if (session === undefined || !splashDone)
  return (
    <main className={`shell splash ${canFadeSplash ? "splash-fade-out" : ""}`}>
      <h1><Wordmark /></h1>
      <SplashRide />
    </main>
  );
  if (!session) return <Login setRecovering={setRecovering} />;
  if (recovering) return (
    <main className="shell">
      <PasswordForm onSaved={() => setRecovering(false)}
        onCancel={() => supabase.auth.signOut({ scope: "local" })} cancelLabel="Cancel and sign out" />
    </main>
  );
  return <Home session={session} />;
}

// A trusted contact opening a shared-trip link needs no account, so that address skips sign-in.
export default function App() {
  const shared = window.location.pathname.match(/^\/t\/([A-Za-z0-9]{20,128})\/?$/);
  return shared ? <SharedTrip token={shared[1]} /> : <Main />;
}
