// Supabase Edge Function "sms-hook": sends Supabase's login code by SMS.
// SMS_PROVIDER = "httpsms" (default), "textbee" (both use your own Android phone) or "fast2sms".
// Secrets (Edge Functions > Secrets):
//   SEND_SMS_HOOK_SECRET  the secret Supabase shows when you create the hook (v1,whsec_...)
//   SMS_PROVIDER          optional: httpsms (default) | textbee | fast2sms
//   HTTPSMS_API_KEY       from httpsms.com/settings        (httpsms)
//   HTTPSMS_FROM          the gateway SIM number, e.g. +91XXXXXXXXXX   (httpsms)
//   TEXTBEE_API_KEY       from app.textbee.dev API keys   (textbee)
//   TEXTBEE_DEVICE_ID     optional: which registered phone sends   (textbee)
//   TEXTBEE_SIM_ID        optional: SIM id on a dual-SIM phone     (textbee)
//   SMS_TEMPLATE          optional message text; {code} is replaced by the code
//   FAST2SMS_API_KEY      Fast2SMS Dev API key             (fast2sms)
//   FAST2SMS_ROUTE        optional: "q" (default, Quick SMS) | "otp"   (fast2sms)
// The login code is never written to the logs.
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const hookSecret = (Deno.env.get("SEND_SMS_HOOK_SECRET") ?? "").replace("v1,whsec_", "");
const provider = (Deno.env.get("SMS_PROVIDER") ?? "httpsms").toLowerCase();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fail = (status: number, message: string) => json(status, { error: { http_code: status, message } });
const template = Deno.env.get("SMS_TEMPLATE") ?? "{code} is your Jaapiva code.";
const text = (otp: string) => template.replace("{code}", otp);

async function sendHttpSms(number: string, otp: string) {
  const key = Deno.env.get("HTTPSMS_API_KEY");
  const from = Deno.env.get("HTTPSMS_FROM");
  if (!key || !from) throw new Error("httpSMS is not configured");
  const res = await fetch("https://api.httpsms.com/v1/messages/send", {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ from, to: `+91${number}`, content: text(otp) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status !== "success") throw new Error(`httpSMS refused: ${res.status} ${data.message ?? ""}`);
}

async function sendTextbee(number: string, otp: string) {
  const key = Deno.env.get("TEXTBEE_API_KEY");
  if (!key) throw new Error("textbee is not configured");
  const body: Record<string, unknown> = { recipients: [`+91${number}`], message: text(otp) };
  const deviceId = Deno.env.get("TEXTBEE_DEVICE_ID");
  const sim = Deno.env.get("TEXTBEE_SIM_ID");
  if (deviceId) body.deviceId = deviceId;
  if (sim && !isNaN(Number(sim))) body.simSubscriptionId = Number(sim);
  const res = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  // 200 only means "queued"; delivery shows in the textbee dashboard.
  if (!res.ok) throw new Error(`textbee refused: ${res.status} ${data.message ?? data.error ?? ""}`);
}

async function sendFast2Sms(number: string, otp: string) {
  const key = Deno.env.get("FAST2SMS_API_KEY");
  if (!key) throw new Error("Fast2SMS is not configured");
  const body = (Deno.env.get("FAST2SMS_ROUTE") ?? "q") === "otp"
    ? { route: "otp", variables_values: otp, numbers: number }
    : { route: "q", message: text(otp), numbers: number };
  const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: { authorization: key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.return !== true) throw new Error(`Fast2SMS refused: ${res.status} ${JSON.stringify(data.message ?? "")}`);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!hookSecret) return fail(500, "SMS service is not configured");

  // Only Supabase can call this: the request must carry a valid signature.
  const payload = await req.text();
  let event: { user: { phone?: string }; sms: { otp?: string } };
  try {
    event = new Webhook(hookSecret).verify(payload, Object.fromEntries(req.headers)) as typeof event;
  } catch {
    return fail(401, "Invalid signature");
  }

  const number = (event.user?.phone ?? "").replace(/\D/g, "").slice(-10); // Indian 10-digit number
  const otp = event.sms?.otp ?? "";
  if (number.length !== 10 || !/^\d{4,10}$/.test(otp)) return fail(400, "Invalid phone number or code");

  try {
    if (provider === "fast2sms") await sendFast2Sms(number, otp);
    else if (provider === "textbee") await sendTextbee(number, otp);
    else await sendHttpSms(number, otp);
  } catch (e) {
    console.error("SMS send failed:", String(e));
    return fail(502, "Could not send the SMS");
  }
  return json(200, {});
});
