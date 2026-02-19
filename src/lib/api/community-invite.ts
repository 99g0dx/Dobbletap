/**
 * Community Invite Link API functions.
 * These call the edge function endpoints for invite link management and public join flows.
 */

import { supabase } from "@/utils/supabase/client";

const BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-8061e72e`;

// ---- Authenticated (brand owner) ----

export async function getCommunityInviteLink(brandUserId: string) {
  const { data, error } = await supabase
    .from("community_invite_links")
    .select("id, token, enabled, join_count, created_at")
    .eq("brand_user_id", brandUserId)
    .eq("enabled", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function generateCommunityInviteLink(brandUserId: string) {
  const { data, error } = await supabase.rpc("generate_community_invite_link", {
    p_brand_user_id: brandUserId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row as { id: string; token: string; enabled: boolean; join_count: number } | null;
}

export async function revokeCommunityInviteLink(brandUserId: string) {
  const { error } = await supabase.rpc("revoke_community_invite_link", {
    p_brand_user_id: brandUserId,
  });
  if (error) throw error;
}

// ---- Public (no auth) ----

export interface DobbleTapVerifyResult {
  found: boolean;
  user_id?: string;
  dobble_tap_user_id?: string | null;
  handles?: Array<{ handle: string; platform: string }>;
}

export async function verifyDobbleTapUser(
  inviteToken: string,
  email: string,
): Promise<DobbleTapVerifyResult> {
  const res = await fetch(`${BASE_URL}/community-fan-verify-dt`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ invite_token: inviteToken, email }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? "Verification failed");
  return json as DobbleTapVerifyResult;
}

export async function verifyCommunityInviteToken(token: string) {
  const res = await fetch(`${BASE_URL}/community-invite/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? "Invalid invite link");
  return json as {
    valid: boolean;
    brand_name: string;
    brand_user_id: string;
    join_count: number;
  };
}

export async function joinCommunity(data: {
  invite_token: string;
  name?: string;
  email?: string;
  handle: string;
  platform: string;
  phone?: string;
  dobble_tap_user_id?: string | null;
}) {
  const res = await fetch(`${BASE_URL}/community-invite/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? "Failed to join community");
  return json as {
    success: boolean;
    fan_id: string;
    message?: string;
    redirect_url?: string;
  };
}
