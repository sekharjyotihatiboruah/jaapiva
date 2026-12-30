import { useEffect, useState } from "react";
import { Icon } from "./lib/ui.jsx";
import { disableDevicePush, enableDevicePush, getDevicePushStatus } from "./lib/devicePush.js";

export default function DeviceNotifications() {
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { let live = true; getDevicePushStatus().then(s => live && setState(s)).catch(() => live && setState("off")); return () => { live = false; }; }, []);
  async function change() {
    setBusy(true); setError("");
    try { if (state === "on") await disableDevicePush(); else await enableDevicePush(); }
    catch (e) { setError(e.message || "Could not update notifications."); }
    finally { setState(await getDevicePushStatus().catch(() => "off")); setBusy(false); }
  }
  return <section className="device-notice">
    <h3><Icon name="bell" size={19} /> Device notifications</h3>
    <p className="hint">Receive ride updates outside Jaapiva. Lock-screen messages do not show names, phone numbers or routes.</p>
    {state === "denied" ? <p className="hint">Notifications are blocked. Allow them in your device or browser settings, then reopen this screen.</p> : state === "unsupported" ? <p className="hint">Not available on this device. In-app notifications still work.</p> : <button className={state === "on" ? "outline" : "primary"} disabled={busy || state === "loading"} onClick={change}>{busy ? "Please wait…" : state === "loading" ? "Checking…" : state === "on" ? "Turn off device notifications" : "Enable device notifications"}</button>}
    {state === "on" && <p className="hint">Enabled on this device.</p>}
    {error && <p className="msg err" role="alert">{error}</p>}
  </section>;
}
