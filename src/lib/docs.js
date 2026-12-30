import { supabase } from "./supabase.js";

const MAX_BYTES = 5 * 1024 * 1024;
export const ACCEPT_PHOTOS = "image/jpeg,image/png,image/webp";
export const ACCEPT = `${ACCEPT_PHOTOS},application/pdf`;

export function vehicleDocPaths(vehicle) {
  return [vehicle.rc_path, vehicle.front_photo_path, vehicle.rear_photo_path, vehicle.driving_licence_path];
}

// Photos are shrunk before upload (slow connections). PDFs go up as they are.
async function shrink(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("resize"))), "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}

// Uploads to the PRIVATE bucket, inside the person's own folder. Returns the storage path.
export async function uploadDoc(uid, kind, file) {
  if (!file) throw new Error("Please choose a file.");
  const isPdf = file.type === "application/pdf";
  if (!isPdf && !file.type.startsWith("image/")) throw new Error("Please choose a photo or a PDF.");
  const body = isPdf ? file : await shrink(file);
  if (body.size > MAX_BYTES) throw new Error("That file is too large. Please choose one under 5 MB.");
  const uploadId = crypto.getRandomValues(new Uint32Array(4)).join("-");
  const path = `${uid}/${kind}-${uploadId}.${isPdf ? "pdf" : "jpg"}`;
  const { error } = await supabase.storage.from("verification-docs").upload(path, body, { contentType: isPdf ? "application/pdf" : "image/jpeg" });
  if (error) throw new Error("Could not upload the file. Please try again.");
  return path;
}

// Short-lived link for an administrator to look at a document.
export async function signedDocUrl(path) {
  const { data, error } = await supabase.storage.from("verification-docs").createSignedUrl(path, 300);
  return error ? null : data.signedUrl;
}

export async function removeDocs(paths) {
  const list = paths.filter(Boolean);
  if (list.length) await supabase.storage.from("verification-docs").remove(list).catch(() => {});
}