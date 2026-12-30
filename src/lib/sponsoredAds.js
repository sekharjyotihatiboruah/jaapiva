import { supabase } from "./supabase.js";

export const BANNER_BUCKET = "sponsored-banners";
export const BANNER_LIMIT = 2 * 1024 * 1024;
export const BANNER_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function bannerUrl(path) {
  return supabase.storage.from(BANNER_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function campaignLink(kind, target) {
  if (kind === "whatsapp") return /^[1-9]\d{7,14}$/.test(target) ? `https://wa.me/${target}` : null;
  if (kind !== "offer") return null;
  try {
    const url = new URL(target);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function campaignDates(start, end) {
  const startsAt = new Date(`${start}T00:00:00+05:30`);
  const endsAt = new Date(`${end}T00:00:00+05:30`);
  endsAt.setUTCDate(endsAt.getUTCDate() + 1);
  if (!(startsAt < endsAt)) return null;
  return { starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() };
}
