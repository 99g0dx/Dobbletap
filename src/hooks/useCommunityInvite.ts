/**
 * React hooks for community invite link management and public join flow.
 */

import { useCallback, useEffect, useState } from "react";
import {
  getCommunityInviteLink,
  generateCommunityInviteLink,
  revokeCommunityInviteLink,
  verifyCommunityInviteToken,
  verifyDobbleTapUser,
  type DobbleTapVerifyResult,
} from "@/lib/api/community-invite";

// ---- Brand owner: manage invite link ----

export function useCommunityInviteLink(brandUserId: string | undefined) {
  const [link, setLink] = useState<{
    id: string;
    token: string;
    enabled: boolean;
    join_count: number;
    created_at?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!brandUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getCommunityInviteLink(brandUserId);
      setLink(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load invite link");
    } finally {
      setLoading(false);
    }
  }, [brandUserId]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const generate = useCallback(async () => {
    if (!brandUserId) return;
    setError(null);
    try {
      const data = await generateCommunityInviteLink(brandUserId);
      if (data) setLink(data);
      return data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate link";
      setError(msg);
      throw e;
    }
  }, [brandUserId]);

  const revoke = useCallback(async () => {
    if (!brandUserId) return;
    setError(null);
    try {
      await revokeCommunityInviteLink(brandUserId);
      setLink(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to revoke link";
      setError(msg);
      throw e;
    }
  }, [brandUserId]);

  return { link, loading, error, generate, revoke, refetch: fetch };
}

// ---- Public: verify Dobble Tap account by email ----

export function useVerifyDobbleTapUser() {
  const [result, setResult] = useState<DobbleTapVerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async (inviteToken: string, email: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await verifyDobbleTapUser(inviteToken, email);
      setResult(data);
      return data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Verification failed";
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { result, loading, error, verify, reset };
}

// ---- Public: verify invite token ----

export function useCommunityInviteByToken(token: string | undefined) {
  const [data, setData] = useState<{
    valid: boolean;
    brand_name: string;
    brand_user_id: string;
    join_count: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError("No invite token");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    verifyCommunityInviteToken(token)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Invalid invite link");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return { data, loading, error };
}
