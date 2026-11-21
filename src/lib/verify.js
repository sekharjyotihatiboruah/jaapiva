import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase.js";

// label, css key
export const VSTATUS = {
  not_submitted: ["Not Submitted", "ns"],
  pending: ["Pending", "pending"],
  under_review: ["Under Review", "review"],
  verified: ["Verified", "verified"],
  rejected: ["Rejected", "rejected"],
  resubmission_required: ["Resubmission Required", "resub"],
};

export const ID_TYPES = { aadhaar: "Aadhaar", voter_id: "Voter ID", pan: "PAN card", passport: "Passport" };

// The signed-in person's own verification state. The database decides what is allowed; this only drives the screens.
export function useVerification(uid) {
  const [state, setState] = useState({ loading: true, phoneOk: false, identity: null, vehicles: [], error: "" });
  const load = useCallback(async () => {
    const [ph, id, veh] = await Promise.all([
      supabase.rpc("my_phone_verified"),
      supabase.from("identity_verifications").select("*").eq("user_id", uid).maybeSingle(),
      supabase.from("vehicles").select("*").eq("owner_id", uid).order("created_at"),
    ]);
    const error = id.error || veh.error ? "Could not load your verification details." : "";
    setState({ loading: false, phoneOk: ph.data === true, identity: id.data ?? null, vehicles: veh.data ?? [], error });
  }, [uid]);
  useEffect(() => { load(); }, [load]);

  const identityOk = state.identity?.status === "verified";
  const verifiedVehicles = state.vehicles.filter((v) => v.status === "verified");
  const steps = [state.phoneOk, identityOk, verifiedVehicles.length > 0];
  return { ...state, reload: load, identityOk, verifiedVehicles, canHost: identityOk && verifiedVehicles.length > 0,
    done: steps.filter(Boolean).length, total: steps.length };
}
