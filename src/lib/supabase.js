import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

// The anon key is public by design. Security comes from Row Level Security
// (added in Step 2), never from hiding this key. Never put the service_role key here.
export const supabase = isConfigured ? createClient(url, anonKey) : null;
