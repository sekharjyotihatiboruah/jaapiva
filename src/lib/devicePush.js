import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "./supabase.js";

const Push = registerPlugin("PushNotifications");
const ID_KEY = "jaapiva-push-installation-v1";
const native = Capacitor.isNativePlatform();
const supported = () => native ? Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("PushNotifications") : typeof Notification !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && window.isSecureContext;
function installationId() {
  let id = localStorage.getItem(ID_KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(ID_KEY, id); }
  return id;
}
function decodeKey(base64) {
  const data = atob(base64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(data, x => x.charCodeAt(0));
}
async function worker() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing) throw new Error("Open the published HTTPS web app to enable notifications.");
  return existing.active ? existing : Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error("Notification service is not ready. Try again.")), 10000))]);
}
async function androidToken() {
  const handles = [];
  let timer;
  try {
    let resolve, reject;
    const token = new Promise((yes, no) => { resolve = yes; reject = no; });
    // Install listeners before register; registration may return immediately.
    handles.push(await Push.addListener("registration", t => resolve(t.value)));
    handles.push(await Push.addListener("registrationError", () => reject(new Error("Android push registration failed. Check the Firebase setup."))));
    timer = setTimeout(() => reject(new Error("Android registration timed out. Try again.")), 20000);
    await Push.register();
    return await token;
  } finally { clearTimeout(timer); await Promise.all(handles.map(h => h.remove())); }
}
async function save(platform, subscription) {
  const previousId = localStorage.getItem(ID_KEY);
  const id = installationId();
  const { error } = await supabase.rpc("push_register_device", { p_installation: id, p_platform: platform, p_subscription: subscription });
  if (error) {
    if (!previousId) localStorage.removeItem(ID_KEY);
    throw new Error("Could not register this device. Check the notification database setup.");
  }
}
export async function getDevicePushStatus() {
  if (!supported()) return "unsupported";
  const permission = native ? (await Push.checkPermissions()).receive : Notification.permission;
  if (permission === "denied") return "denied";
  const id = localStorage.getItem(ID_KEY);
  if (permission !== "granted" || !id) return "off";
  const { data, error } = await supabase.rpc("push_device_enabled", { p_installation: id });
  if (error) return "off";
  if (!data) return "off";
  if (!native && !(await (await worker()).pushManager.getSubscription())) return "off";
  return "on";
}
export async function enableDevicePush() {
  if (!supported()) throw new Error("Device push is not supported here. In-app notifications still work.");
  if (native) {
    let { receive } = await Push.checkPermissions();
    if (receive !== "granted") ({ receive } = await Push.requestPermissions());
    if (receive !== "granted") throw new Error("Allow notifications in your phone settings.");
    await Push.createChannel({ id: "jaapiva_rides", name: "Ride updates", importance: 4, visibility: 0 });
    await save("android", { token: await androidToken() });
  } else {
    const key = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY;
    if (!key) throw new Error("Web push is not configured yet.");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Allow notifications in your browser settings.");
    const registration = await worker();
    let sub = await registration.pushManager.getSubscription();
    if (!sub) sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(key) });
    await save("web", sub.toJSON());
  }
}
export async function disableDevicePush() {
  const id = localStorage.getItem(ID_KEY);
  if (!id) return;
  const { error } = await supabase.rpc("push_unregister_device", { p_installation: id });
  if (error) throw new Error("Could not disable notifications. Try again when connected.");
  if (native && supported()) await Push.unregister().catch(() => {});
  if (!native && supported()) {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    await sub?.unsubscribe().catch(() => {});
  }
  localStorage.removeItem(ID_KEY);
}
// Refresh a native token on app open; opt-in is required first. No new permission prompt.
export async function refreshDevicePush() {
  if (await getDevicePushStatus() !== "on") return;
  if (native) await save("android", { token: await androidToken() });
}
export async function listenForPushOpen(callback) {
  if (native && supported()) {
    const h = await Push.addListener("pushNotificationActionPerformed", callback);
    return () => h.remove();
  }
  const handler = e => { if (e.data?.type === "JAAPIVA_OPEN_NOTIFICATIONS") callback(); };
  navigator.serviceWorker?.addEventListener("message", handler);
  return () => navigator.serviceWorker?.removeEventListener("message", handler);
}
