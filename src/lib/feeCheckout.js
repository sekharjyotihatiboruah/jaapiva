import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "./supabase.js";

const browser = registerPlugin("FeeCheckoutBrowser");

export const useNativeCheckoutBrowser = Capacitor.getPlatform() === "android";

export function openNativeCheckout(url) {
  return browser.open({ url });
}

export async function requestFeeCheckout(role, action) {
  const { data, error } = await supabase.functions.invoke("fee-checkout", { body: { role, action } });
  if (error) {
    const details = await error.context?.json?.().catch(() => null);
    throw new Error(details?.error || "Could not reach fee checkout. Please try again.");
  }
  return data;
}
