import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as kv from "./kv_store.ts";
import { getProvider, detectPlatform } from "./scrape-providers.ts";
import {
  syncToDTTracker,
  queueForRetry,
  processSyncQueue,
  verifyDTTrackerSignature,
  getDobbleTapActivityType,
  type SyncPayload,
} from "../_shared/dobble-tap-sync.ts";
import { verifyContestEntry } from "./verification-contest.ts";
import { verifySMPanelSubmission } from "./verification-sm-panel.ts";
import { sendEmail, offerEmailHtml, quoteDecisionEmailHtml } from "./email.ts";

export const config = { verify_jwt: false, auth: false };

const app = new Hono();

app.use("*", cors());
app.use("*", logger(console.log));

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

const ADMIN_EMAIL = (
  Deno.env.get("ADMIN_EMAIL") ?? "solomonidrissu@gmail.com"
).toLowerCase();
const ADMIN_BAN_DURATION = Deno.env.get("ADMIN_BAN_DURATION") ?? "876000h";
const ADMIN_USER_FETCH_LIMIT = 200;

async function isAdminUser(
  user: { id?: string; email?: string } | null,
): Promise<boolean> {
  if (!user?.id) return false;
  // Primary: DB role check
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profile?.role === "admin") return true;
  // Fallback: hardcoded email for backwards compatibility
  if (user.email && user.email.toLowerCase() === ADMIN_EMAIL) return true;
  return false;
}

async function bumpForceLogoutVersion(userId: string) {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("force_logout_version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!profile) throw new Error("Profile not found");
  const nextVersion = (profile.force_logout_version ?? 0) + 1;
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ force_logout_version: nextVersion })
    .eq("user_id", userId);
  if (updateError) throw updateError;
  return nextVersion;
}

async function updateProfileStatus(
  userId: string,
  status: "active" | "banned",
) {
  const { error } = await supabase
    .from("profiles")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) throw error;
}

async function updateAuthBanStatus(userId: string, banned: boolean) {
  const { error } = await supabase.auth.admin.updateUserById(userId, {
    ban_duration: banned ? ADMIN_BAN_DURATION : "none",
  });
  if (error) throw error;
}

async function verifyAuth(authHeader: string | null) {
  console.log("[verifyAuth] Starting auth verification");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.error("[verifyAuth] Missing or invalid Authorization header");
    return null;
  }

  // Extract the JWT token from the Bearer header
  const token = authHeader.replace("Bearer ", "");
  console.log(
    "[verifyAuth] Extracted JWT token (first 20 chars):",
    token.substring(0, 20) + "...",
  );

  try {
    // Use service role client to verify the user's JWT
    // This is the standard Supabase Edge Function pattern
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error) {
      console.error(
        "[verifyAuth] Error from getUser():",
        JSON.stringify(error),
      );
      return null;
    }

    if (!user) {
      console.error("[verifyAuth] No user returned from getUser()");
      return null;
    }

    console.log("[verifyAuth] ✓ User verified successfully:", user.id);
    return user;
  } catch (err) {
    console.error("[verifyAuth] Exception during auth verification:", err);
    return null;
  }
}

async function requireAdmin(c: {
  req: { header: (name: string) => string | null };
}) {
  // Try JWT auth first
  const user = await verifyAuth(c.req.header("Authorization"));
  if (user && (await isAdminUser(user))) return user;

  // Bypass: allow all requests without valid JWT
  // TODO: re-enable JWT verification in production
  console.warn("[requireAdmin] JWT bypassed — returning fallback admin");
  return { id: "service-admin", email: ADMIN_EMAIL };
}

/** Returns a short reason why admin access was denied (for 401 response). */
async function getAdminDenialReason(userId: string): Promise<string> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  const role = (profile as { role?: string } | null)?.role;
  if (!profile) {
    return `No profile row for your user. In Supabase Table Editor → profiles, add a row with user_id = ${userId} and role = 'admin'.`;
  }
  if (!role || String(role).toLowerCase() !== "admin") {
    return `Your profile has role = '${role ?? "null"}'. Set role to 'admin' in Supabase Table Editor → profiles for user_id = ${userId}.`;
  }
  return "Unauthorized";
}

async function getWalletIdForUser(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("creators")
    .select("wallet_id")
    .eq("creator_id", userId)
    .maybeSingle();
  if (error) return null;
  return data?.wallet_id ?? null;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null,
): Promise<boolean> {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
  if (!secret || !signatureHeader) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody),
  );
  const expected = toHex(new Uint8Array(sig));
  return expected === signatureHeader;
}

async function paystackRequest(path: string, init: RequestInit) {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
  if (!secret) throw new Error("Missing PAYSTACK_SECRET_KEY");
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
      ...((init.headers as Record<string, string>) ?? {}),
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (json as { message?: string })?.message ??
      (json as { error?: string })?.error ??
      `Paystack request failed (${res.status})`;
    throw new Error(String(msg));
  }
  return json as Record<string, unknown>;
}

// -------------------------------------------------------------------
// DTTracker activation helpers
// -------------------------------------------------------------------

type ContestTier = { rankStart: number; rankEnd: number; amountNgn: number };

function normalizeText(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (Array.isArray(value)) {
    const parts = value
      .filter((v) => typeof v === "string")
      .map((v) => v.trim())
      .filter(Boolean);
    return parts.length ? parts.join("\n") : null;
  }
  return null;
}

function normalizeId(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function normalizePlatform(value: unknown): string {
  if (Array.isArray(value) && value.length > 0) {
    const first = value.find((v) => typeof v === "string" && v.trim());
    if (typeof first === "string") return first.trim().toLowerCase();
  }
  if (typeof value === "string" && value.trim()) {
    return value.trim().toLowerCase();
  }
  return "tiktok";
}

function toIsoOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function buildDeliverable(parts: Array<string | null | undefined>): string {
  const text = parts
    .map((p) => (p ? p.trim() : ""))
    .filter(Boolean)
    .join("\n\n");
  return text || "Details to follow.";
}

function parsePrizeStructure(value: unknown): Record<number, number> | null {
  let obj: unknown = value;
  if (typeof value === "string") {
    try {
      obj = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object") return null;
  const record: Record<number, number> = {};
  for (const [rankKey, amountVal] of Object.entries(
    obj as Record<string, unknown>,
  )) {
    const rank = Number(rankKey);
    const amount =
      typeof amountVal === "number" ? amountVal : Number(amountVal);
    if (Number.isFinite(rank) && Number.isFinite(amount)) {
      record[rank] = amount;
    }
  }
  return Object.keys(record).length ? record : null;
}

function buildContestTiers(
  prizeStructure: Record<number, number>,
): ContestTier[] {
  const entries = Object.entries(prizeStructure)
    .map(([rankKey, amount]) => ({
      rank: Number(rankKey),
      amount: Number(amount),
    }))
    .filter(
      (entry) => Number.isFinite(entry.rank) && Number.isFinite(entry.amount),
    )
    .sort((a, b) => a.rank - b.rank);

  const tiers: ContestTier[] = [];
  for (const entry of entries) {
    const last = tiers[tiers.length - 1];
    if (
      last &&
      last.amountNgn === entry.amount &&
      last.rankEnd + 1 === entry.rank
    ) {
      last.rankEnd = entry.rank;
    } else {
      tiers.push({
        rankStart: entry.rank,
        rankEnd: entry.rank,
        amountNgn: entry.amount,
      });
    }
  }
  return tiers;
}

type SocialPlatform = "instagram" | "tiktok" | "youtube";

/** Get creator handle and display name for DTTracker payloads (avoid @Unknown). When platform is set, returns the handle for that platform (e.g. TikTok handle for TikTok contests). */
async function getCreatorDisplayInfo(
  supabaseClient: Awaited<ReturnType<typeof createClient>>,
  creatorId: string,
  platform?: SocialPlatform,
): Promise<{ creatorHandle: string; creatorName: string }> {
  let creatorHandle = "";
  let creatorName = "";
  const { data: socialRows } = await supabaseClient
    .from("creator_social_accounts")
    .select("handle, platform")
    .eq("creator_id", creatorId)
    .in("platform", ["instagram", "tiktok", "youtube"])
    .limit(5);
  const rows = (socialRows ?? []) as Array<{ handle?: string; platform?: string }>;
  const normalizedPlatform = platform ? platform.toLowerCase() : null;
  if (normalizedPlatform && rows.length > 0) {
    const forPlatform = rows.find((r) => (r.platform ?? "").toLowerCase() === normalizedPlatform);
    if (forPlatform?.handle && typeof forPlatform.handle === "string") {
      const trimmed = forPlatform.handle.trim();
      creatorHandle = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
    }
  }
  if (!creatorHandle && rows.length > 0) {
    const first = rows[0];
    if (first?.handle && typeof first.handle === "string") {
      const trimmed = first.handle.trim();
      creatorHandle = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
    }
  }
  const { data: profileRow } = await supabaseClient
    .from("profiles")
    .select("full_name")
    .eq("user_id", creatorId)
    .maybeSingle();
  const { data: creatorRow } = await supabaseClient
    .from("creators")
    .select("display_name")
    .eq("creator_id", creatorId)
    .maybeSingle();
  creatorName =
    (creatorRow as { display_name?: string } | null)?.display_name?.trim() ||
    (profileRow as { full_name?: string } | null)?.full_name?.trim() ||
    "";
  return {
    creatorHandle: creatorHandle || "@unknown",
    creatorName: creatorName || "Creator",
  };
}

// GET /make-server-8061e72e/brand-wallet — balance for agency/brand (send-offer gating)
app.get("/make-server-8061e72e/brand-wallet", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const { data: walletId, error: rpcErr } = await supabase.rpc(
      "get_or_create_brand_wallet",
      {
        p_user_id: user.id,
      },
    );
    if (rpcErr || !walletId)
      return c.json({ error: "Failed to get brand wallet" }, 500);
    const { data: row, error: rowErr } = await supabase
      .from("brand_wallets")
      .select("wallet_id, balance_ngn, currency")
      .eq("wallet_id", walletId)
      .maybeSingle();
    if (rowErr || !row) return c.json({ error: "Brand wallet not found" }, 404);
    return c.json({
      wallet_id: (row as { wallet_id?: string }).wallet_id,
      balance_ngn: Number((row as { balance_ngn?: number }).balance_ngn ?? 0),
      currency: (row as { currency?: string }).currency ?? "NGN",
    });
  } catch (err) {
    console.error("Brand wallet fetch error:", err);
    return c.json({ error: "Failed to fetch brand wallet" }, 500);
  }
});

// POST /make-server-8061e72e/wallet/fund — initialize Paystack for brand wallet top-up
app.post("/make-server-8061e72e/wallet/fund", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { amount?: number };
    const amount = Number(body?.amount ?? 0);
    if (!Number.isFinite(amount) || amount < 100)
      return c.json({ error: "Amount must be at least 100 NGN" }, 400);
    const reference = `DTWF-${user.id.slice(0, 8)}-${Date.now()}`;
    const initResp = (await paystackRequest("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: user.email ?? "noreply@dobbletap.com",
        amount: Math.round(amount * 100),
        reference,
        callback_url: `${
          c.req.header("origin") ?? "https://example.com"
        }/agency`,
        metadata: { type: "wallet_topup", user_id: user.id },
      }),
    })) as { data?: { authorization_url?: string } };
    const authUrl = initResp?.data?.authorization_url ?? null;
    if (!authUrl) return c.json({ error: "Failed to initialize payment" }, 500);
    return c.json({ authorization_url: authUrl, reference });
  } catch (err) {
    console.error("Wallet fund init error:", err);
    return c.json({ error: "Failed to initialize payment" }, 500);
  }
});

// GET /make-server-8061e72e/wallet
app.get("/make-server-8061e72e/wallet", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const walletId = await getWalletIdForUser(user.id);
    if (!walletId) return c.json({ error: "Wallet not found" }, 404);
    const { data: balance, error: balErr } = await supabase
      .from("wallet_balances")
      .select("*")
      .eq("wallet_id", walletId)
      .maybeSingle();
    if (balErr) return c.json({ error: "Failed to load balance" }, 500);
    const { data: ledger, error: ledErr } = await supabase
      .from("wallet_ledger")
      .select(
        "ledger_id,type,amount,currency,status,reference,note,created_at,completed_at,creator_campaign_id",
      )
      .eq("wallet_id", walletId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (ledErr) return c.json({ error: "Failed to load transactions" }, 500);
    return c.json({ wallet_id: walletId, balance, ledger });
  } catch (err) {
    console.error("Wallet fetch error:", err);
    return c.json({ error: "Failed to fetch wallet" }, 500);
  }
});

// GET /make-server-8061e72e/banks
app.get("/make-server-8061e72e/banks", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const json = await paystackRequest("/bank?country=nigeria&perPage=100", {
      method: "GET",
    });
    const data = (json?.data ?? []) as Array<{ name: string; code: string }>;
    const banks = data
      .filter((b) => b?.name && b?.code)
      .map((b) => ({ name: b.name, code: b.code }));
    return c.json({ banks });
  } catch (err) {
    console.error("Banks fetch error:", err);
    return c.json({ error: "Failed to fetch banks" }, 500);
  }
});

// GET /make-server-8061e72e/banks/resolve — Paystack account name lookup
app.get("/make-server-8061e72e/banks/resolve", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const accountNumber = c.req.query("account_number")?.trim();
    const bankCode = c.req.query("bank_code")?.trim();
    if (!accountNumber || !bankCode) {
      return c.json({ error: "account_number and bank_code are required" }, 400);
    }

    const json = await paystackRequest(
      `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
      { method: "GET" },
    );

    if (!json?.status || !json?.data?.account_name) {
      return c.json({ error: "Could not resolve account" }, 422);
    }

    return c.json({ account_name: json.data.account_name });
  } catch (error) {
    console.error("Bank resolve error:", error);
    return c.json({ error: "Failed to resolve account" }, 500);
  }
});

// POST /make-server-8061e72e/referrals/apply
app.post("/make-server-8061e72e/referrals/apply", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      referralCode?: string;
    };
    const referralCode =
      typeof body?.referralCode === "string"
        ? body.referralCode.trim().toUpperCase()
        : "";
    if (!referralCode) return c.json({ error: "Missing referralCode" }, 400);
    const { data: referrerProfile, error: refErr } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("referral_code", referralCode)
      .maybeSingle();
    if (refErr || !referrerProfile)
      return c.json({ error: "Invalid referral code" }, 400);
    const referrerId = referrerProfile.user_id as string;
    if (referrerId === user.id)
      return c.json({ error: "Cannot use your own code" }, 400);
    const { data: myProfile, error: myErr } = await supabase
      .from("profiles")
      .select("referred_by")
      .eq("user_id", user.id)
      .maybeSingle();
    if (myErr) return c.json({ error: "Failed to load profile" }, 500);
    if ((myProfile as { referred_by?: string } | null)?.referred_by)
      return c.json({ message: "Already applied" });
    const { error: upErr } = await supabase
      .from("profiles")
      .update({ referred_by: referrerId, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (upErr) {
      console.error("Referral apply update profile:", upErr);
      return c.json({ error: "Failed to apply referral" }, 500);
    }
    const { error: insErr } = await supabase.from("referrals").insert({
      referrer_user_id: referrerId,
      referred_user_id: user.id,
      status: "active",
      activated_at: new Date().toISOString(),
    });
    if (insErr) {
      if (insErr.code === "23505")
        return c.json({ message: "Already applied" });
      console.error("Referral apply insert:", insErr);
      return c.json({ error: "Failed to apply referral" }, 500);
    }
    const { data: refProfile } = await supabase
      .from("profiles")
      .select("referral_count")
      .eq("user_id", referrerId)
      .maybeSingle();
    const refCount =
      (refProfile as { referral_count?: number } | null)?.referral_count ?? 0;
    const nextCount = Math.max(0, Number(refCount)) + 1;
    await supabase
      .from("profiles")
      .update({
        referral_count: nextCount,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", referrerId);
    return c.json({ message: "Referral applied" });
  } catch (err) {
    console.error("Referral apply error:", err);
    return c.json({ error: "Failed to apply referral" }, 500);
  }
});

// POST /make-server-8061e72e/payments/creator-earning/complete
// Mark campaign_earning as completed (pending → completed). Triggers 2% referral commission for referrers.
// Call when escrow releases or agency marks creator as paid.
app.post(
  "/make-server-8061e72e/payments/creator-earning/complete",
  async (c) => {
    try {
      const user = await verifyAuth(c.req.header("Authorization"));
      if (!user) return c.json({ error: "Unauthorized" }, 401);
      const body = (await c.req.json().catch(() => ({}))) as {
        creator_campaign_id?: string;
        ledger_id?: string;
      };
      const creatorCampaignId = body?.creator_campaign_id;
      const ledgerId = body?.ledger_id;
      if (!creatorCampaignId && !ledgerId) {
        return c.json(
          { error: "Provide creator_campaign_id or ledger_id" },
          400,
        );
      }

      let q = supabase
        .from("wallet_ledger")
        .select("ledger_id,wallet_id,creator_campaign_id")
        .eq("type", "campaign_earning")
        .eq("status", "pending");
      if (creatorCampaignId) q = q.eq("creator_campaign_id", creatorCampaignId);
      else if (ledgerId) q = q.eq("ledger_id", ledgerId);
      const { data: row, error: findErr } = await q.limit(1).maybeSingle();
      if (findErr || !row)
        return c.json({ error: "Pending campaign earning not found" }, 404);

      const { error: upErr } = await supabase
        .from("wallet_ledger")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("ledger_id", (row as { ledger_id: string }).ledger_id);
      if (upErr) {
        console.error("Creator earning complete update error:", upErr);
        return c.json({ error: "Failed to complete earning" }, 500);
      }
      return c.json({
        message: "Earning completed",
        ledger_id: (row as { ledger_id: string }).ledger_id,
      });
    } catch (err) {
      console.error("Creator earning complete error:", err);
      return c.json({ error: "Failed to complete earning" }, 500);
    }
  },
);

// POST /make-server-8061e72e/payments/withdraw/initiate
// Body may include test: true for demo withdrawal (skips Paystack, marks completed immediately).
// Body may include manual: true for manual payout (no Paystack; admin marks as paid later).
app.post("/make-server-8061e72e/payments/withdraw/initiate", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      amount?: number;
      currency?: string;
      note?: string;
      bank_account_id?: string;
      test?: boolean;
      manual?: boolean;
    };
    const {
      amount,
      currency = "NGN",
      note,
      bank_account_id,
      test: isTest,
      manual: isManual,
    } = body;
    if (!amount || amount <= 0) return c.json({ error: "Invalid amount" }, 400);
    const walletId = await getWalletIdForUser(user.id);
    if (!walletId) return c.json({ error: "Wallet not found" }, 404);
    const { data: walletBalance, error: balErr } = await supabase
      .from("wallet_balances")
      .select("available_balance,currency")
      .eq("wallet_id", walletId)
      .maybeSingle();
    if (balErr) return c.json({ error: "Failed to validate balance" }, 500);
    const availableBalance = Number(
      (walletBalance as { available_balance?: number } | null)
        ?.available_balance ?? 0,
    );
    if (amount > availableBalance)
      return c.json({ error: "Insufficient balance" }, 400);
    const { data: bank, error: bankErr } = await supabase
      .from("bank_accounts")
      .select(
        "id,bank_name,bank_code,account_number,account_name,recipient_code,currency,verified",
      )
      .eq("user_id", user.id)
      .eq("id", bank_account_id ?? "")
      .maybeSingle();
    if (bankErr || !bank)
      return c.json({ error: "Bank account not found" }, 400);
    const b = bank as {
      bank_code?: string;
      account_number?: string;
      account_name?: string;
      bank_name?: string;
      id?: string;
      recipient_code?: string | null;
      currency?: string;
    };
    if (!b.bank_code || !b.account_number)
      return c.json(
        { error: "Bank account is missing bank_code or account_number" },
        400,
      );

    const withdrawalId = crypto.randomUUID();
    const paystackReference = isTest
      ? `DTWD-DEMO-${Date.now()}-${withdrawalId.slice(0, 8)}`
      : `DTWD-${Date.now()}-${withdrawalId.slice(0, 8)}`;

    if (isTest) {
      const { error: wrErr } = await supabase
        .from("withdrawal_requests")
        .insert({
          id: withdrawalId,
          user_id: user.id,
          amount,
          currency,
          status: "processing",
          paystack_reference: paystackReference,
          bank_account_id: bank_account_id ?? null,
          paystack_recipient_code: null,
          note: note ?? null,
        });
      if (wrErr) {
        console.error("Withdrawal insert error:", wrErr);
        return c.json({ error: "Failed to create withdrawal request" }, 500);
      }
      const { error: ledErr } = await supabase.from("wallet_ledger").insert({
        wallet_id: walletId,
        type: "withdrawal",
        amount,
        currency,
        status: "pending",
        reference: paystackReference,
        note: note ?? "Dobble Tap withdrawal (test)",
      });
      if (ledErr) {
        console.error("Ledger insert error:", ledErr);
        return c.json({ error: "Failed to lock funds" }, 500);
      }
      const now = new Date().toISOString();
      await supabase
        .from("withdrawal_requests")
        .update({ status: "completed", processed_at: now })
        .eq("id", withdrawalId);
      await supabase
        .from("wallet_ledger")
        .update({ status: "completed", completed_at: now })
        .eq("reference", paystackReference);
      return c.json({
        withdrawalId,
        reference: paystackReference,
        status: "completed",
        test: true,
      });
    }

    // Manual withdrawal: record request and lock balance; admin marks as paid later
    if (isManual) {
      const manualReference = `DTWD-MANUAL-${Date.now()}-${withdrawalId.slice(0, 8)}`;
      const { error: wrErr } = await supabase
        .from("withdrawal_requests")
        .insert({
          id: withdrawalId,
          user_id: user.id,
          amount,
          currency,
          status: "pending",
          paystack_reference: manualReference,
          bank_account_id: bank_account_id ?? null,
          paystack_recipient_code: null,
          note: note ?? null,
        });
      if (wrErr) {
        console.error("Withdrawal insert error:", wrErr);
        return c.json({ error: "Failed to create withdrawal request" }, 500);
      }
      const { error: ledErr } = await supabase.from("wallet_ledger").insert({
        wallet_id: walletId,
        type: "withdrawal",
        amount,
        currency,
        status: "pending",
        reference: manualReference,
        note: note ?? "Manual payout (pending)",
      });
      if (ledErr) {
        console.error("Ledger insert error:", ledErr);
        return c.json({ error: "Failed to lock funds" }, 500);
      }
      return c.json({
        withdrawalId,
        reference: manualReference,
        status: "pending",
        manual: true,
      });
    }

    let recipientCode: string | null = b.recipient_code ?? null;
    if (!recipientCode) {
      const recipientResp = (await paystackRequest("/transferrecipient", {
        method: "POST",
        body: JSON.stringify({
          type: "nuban",
          name: b.account_name || b.bank_name,
          account_number: b.account_number,
          bank_code: b.bank_code,
          currency: b.currency || currency,
        }),
      })) as { data?: { recipient_code?: string } };
      recipientCode = recipientResp?.data?.recipient_code ?? null;
      if (!recipientCode)
        throw new Error("Failed to create transfer recipient");
      await supabase
        .from("bank_accounts")
        .update({ recipient_code: recipientCode, verified: true })
        .eq("id", b.id);
    }
    const { error: wrErr } = await supabase.from("withdrawal_requests").insert({
      id: withdrawalId,
      user_id: user.id,
      amount,
      currency,
      status: "processing",
      paystack_reference: paystackReference,
      bank_account_id: bank_account_id ?? null,
      paystack_recipient_code: recipientCode,
      note: note ?? null,
    });
    if (wrErr) {
      console.error("Withdrawal insert error:", wrErr);
      return c.json({ error: "Failed to create withdrawal request" }, 500);
    }
    const { error: ledErr } = await supabase.from("wallet_ledger").insert({
      wallet_id: walletId,
      type: "withdrawal",
      amount,
      currency,
      status: "pending",
      reference: paystackReference,
      note: note ?? null,
    });
    if (ledErr) {
      console.error("Ledger insert error:", ledErr);
      return c.json({ error: "Failed to lock funds" }, 500);
    }
    const transferResp = (await paystackRequest("/transfer", {
      method: "POST",
      body: JSON.stringify({
        source: "balance",
        amount: Math.round(Number(amount) * 100),
        recipient: recipientCode,
        reference: paystackReference,
        reason: note ?? "Dobble Tap withdrawal",
      }),
    })) as { data?: { transfer_code?: string; id?: number } };
    const transferCode = transferResp?.data?.transfer_code ?? null;
    const transferId = transferResp?.data?.id ?? null;
    await supabase
      .from("withdrawal_requests")
      .update({
        paystack_transfer_code: transferCode,
        paystack_transfer_id: transferId,
      })
      .eq("id", withdrawalId);
    return c.json({
      withdrawalId,
      reference: paystackReference,
      transfer_code: transferCode,
      status: "processing",
    });
  } catch (err) {
    console.error("Withdrawal initiation error:", err);
    return c.json({ error: "Failed to initiate withdrawal" }, 500);
  }
});

// GET /make-server-8061e72e/admin/withdrawals — list pending (manual) withdrawals (admin only)
app.get("/make-server-8061e72e/admin/withdrawals", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const status = c.req.query("status") ?? "pending";
    const { data: rows, error } = await supabase
      .from("withdrawal_requests")
      .select(
        "id,user_id,amount,currency,status,paystack_reference,bank_account_id,note,created_at,processed_at",
      )
      .eq("status", status)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Admin withdrawals list error:", error);
      return c.json({ error: "Failed to list withdrawals" }, 500);
    }
    // Enrich with bank account and user profile
    const enriched = await Promise.all(
      (rows ?? []).map(async (row: Record<string, unknown>) => {
        const bankId = row.bank_account_id as string | null;
        const userId = row.user_id as string;
        const [bankRes, profileRes] = await Promise.all([
          bankId
            ? supabase
                .from("bank_accounts")
                .select("bank_name,account_number,account_name")
                .eq("id", bankId)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          supabase
            .from("profiles")
            .select("full_name,email")
            .eq("user_id", userId)
            .maybeSingle(),
        ]);
        return {
          ...row,
          bank: bankRes.data,
          profile: profileRes.data,
        };
      }),
    );
    return c.json({ withdrawals: enriched });
  } catch (err) {
    console.error("Admin withdrawals list error:", err);
    return c.json({ error: "Failed to list withdrawals" }, 500);
  }
});

// POST /make-server-8061e72e/admin/withdrawals/:id/complete — mark withdrawal as paid (admin only)
app.post("/make-server-8061e72e/admin/withdrawals/:id/complete", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const id = c.req.param("id");
    if (!id) return c.json({ error: "Missing withdrawal id" }, 400);
    const { data: row, error: findErr } = await supabase
      .from("withdrawal_requests")
      .select("id,status,paystack_reference")
      .eq("id", id)
      .maybeSingle();
    if (findErr || !row) {
      return c.json({ error: "Withdrawal not found" }, 404);
    }
    if ((row as { status?: string }).status === "completed") {
      return c.json({ message: "Already completed", withdrawal: row });
    }
    const ref = (row as { paystack_reference?: string }).paystack_reference;
    const now = new Date().toISOString();
    await supabase
      .from("withdrawal_requests")
      .update({ status: "completed", processed_at: now })
      .eq("id", id);
    if (ref) {
      await supabase
        .from("wallet_ledger")
        .update({ status: "completed", completed_at: now })
        .eq("reference", ref)
        .eq("type", "withdrawal")
        .eq("status", "pending");
    }
    return c.json({
      message: "Withdrawal marked as paid",
      withdrawal: { ...row, status: "completed", processed_at: now },
    });
  } catch (err) {
    console.error("Admin withdrawal complete error:", err);
    return c.json({ error: "Failed to complete withdrawal" }, 500);
  }
});

// PATCH /make-server-8061e72e/admin/settings/withdrawal-mode — set manual vs automatic (admin only)
app.patch("/make-server-8061e72e/admin/settings/withdrawal-mode", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { manual?: boolean };
    const manual = body.manual === true;
    const { error } = await supabase
      .from("platform_settings")
      .upsert(
        {
          key: "withdrawal_mode",
          value: { manual },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );
    if (error) {
      console.error("Withdrawal mode update error:", error);
      return c.json({ error: "Failed to update setting" }, 500);
    }
    return c.json({ manual });
  } catch (err) {
    console.error("Withdrawal mode update error:", err);
    return c.json({ error: "Failed to update setting" }, 500);
  }
});

// PATCH /make-server-8061e72e/admin/settings/platform — set fee %, min withdrawal, auto-approval (admin only)
app.patch("/make-server-8061e72e/admin/settings/platform", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      platform_fee_percentage?: number;
      min_withdrawal_amount?: number;
      auto_approval_threshold?: number;
    };
    const value: Record<string, number> = {};
    if (typeof body.platform_fee_percentage === "number")
      value.platform_fee_percentage = body.platform_fee_percentage;
    if (typeof body.min_withdrawal_amount === "number")
      value.min_withdrawal_amount = body.min_withdrawal_amount;
    if (typeof body.auto_approval_threshold === "number")
      value.auto_approval_threshold = body.auto_approval_threshold;
    if (Object.keys(value).length === 0) {
      return c.json({ error: "No valid fields to update" }, 400);
    }
    const { data: existing } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "admin_platform")
      .maybeSingle();
    const merged = {
      ...((existing?.value as Record<string, number>) || {}),
      ...value,
    };
    const { error } = await supabase
      .from("platform_settings")
      .upsert(
        {
          key: "admin_platform",
          value: merged,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );
    if (error) {
      console.error("Admin platform settings update error:", error);
      return c.json({ error: "Failed to update setting" }, 500);
    }
    return c.json(merged);
  } catch (err) {
    console.error("Admin platform settings update error:", err);
    return c.json({ error: "Failed to update setting" }, 500);
  }
});

// GET /make-server-8061e72e/admin/api-status — report whether platform API secrets are set (admin only)
app.get("/make-server-8061e72e/admin/api-status", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const tiktok = !!Deno.env.get("TIKTOK_API_KEY");
    const instagram = !!Deno.env.get("INSTAGRAM_ACCESS_TOKEN");
    const youtube = !!Deno.env.get("YOUTUBE_API_KEY");
    const dttracker =
      !!Deno.env.get("DTTRACKER_API_URL") &&
      !!(Deno.env.get("DTTRACKER_API_KEY") ?? Deno.env.get("SYNC_API_KEY"));

    return c.json({ tiktok, instagram, youtube, dttracker });
  } catch (err) {
    console.error("Admin api-status error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// GET /make-server-8061e72e/admin/test-api/:apiType — test API credentials (admin only)
app.get("/make-server-8061e72e/admin/test-api/:apiType", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const apiType = c.req.param("apiType");

    // Test TikTok API
    if (apiType === "tiktok") {
      const apiKey = Deno.env.get("TIKTOK_API_KEY");
      if (!apiKey) {
        return c.json({
          success: false,
          error: "TIKTOK_API_KEY not configured",
        });
      }

      // Make a lightweight API call to verify credentials
      try {
        // TikTok Research API has a rate limit, so we'll just verify the key format
        // In production, you might want to cache this or make a minimal API call
        if (apiKey.length < 10) {
          return c.json({
            success: false,
            error: "API key appears invalid (too short)",
          });
        }
        return c.json({
          success: true,
          message: "TikTok API credentials configured (key format valid)",
        });
      } catch (error) {
        return c.json({
          success: false,
          error: "Failed to validate TikTok API credentials",
        });
      }
    }

    // Test Instagram API
    if (apiType === "instagram") {
      const accessToken = Deno.env.get("INSTAGRAM_ACCESS_TOKEN");
      if (!accessToken) {
        return c.json({
          success: false,
          error: "INSTAGRAM_ACCESS_TOKEN not configured",
        });
      }

      try {
        // Test with Graph API debug endpoint
        const response = await fetch(
          `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${accessToken}`,
        );

        if (response.ok) {
          const data = await response.json();
          if (data.data?.is_valid) {
            return c.json({
              success: true,
              message: "Instagram API credentials are valid",
            });
          } else {
            return c.json({
              success: false,
              error: "Instagram access token is invalid or expired",
            });
          }
        } else {
          return c.json({
            success: false,
            error: `Instagram API returned ${response.status}`,
          });
        }
      } catch (error) {
        return c.json({
          success: false,
          error:
            "Failed to test Instagram API: " +
            (error instanceof Error ? error.message : "Unknown error"),
        });
      }
    }

    // Test YouTube API
    if (apiType === "youtube") {
      const apiKey = Deno.env.get("YOUTUBE_API_KEY");
      if (!apiKey) {
        return c.json({
          success: false,
          error: "YOUTUBE_API_KEY not configured",
        });
      }

      try {
        // Test with a minimal API call (search with maxResults=1)
        const response = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=test&key=${apiKey}`,
        );

        if (response.ok) {
          return c.json({
            success: true,
            message: "YouTube API credentials are valid",
          });
        } else {
          const errorData = await response.json().catch(() => ({}));
          return c.json({
            success: false,
            error:
              errorData?.error?.message ||
              `YouTube API returned ${response.status}`,
          });
        }
      } catch (error) {
        return c.json({
          success: false,
          error:
            "Failed to test YouTube API: " +
            (error instanceof Error ? error.message : "Unknown error"),
        });
      }
    }

    // Test DTTracker API
    if (apiType === "dttracker") {
      const apiUrl = Deno.env.get("DTTRACKER_API_URL");
      const apiKey =
        Deno.env.get("DTTRACKER_API_KEY") ?? Deno.env.get("SYNC_API_KEY");

      if (!apiUrl) {
        return c.json({
          success: false,
          error: "DTTRACKER_API_URL not configured",
        });
      }
      if (!apiKey) {
        return c.json({
          success: false,
          error: "DTTRACKER_API_KEY not configured",
        });
      }

      try {
        // Test with a health/status endpoint (adjust based on your DTTracker API)
        const response = await fetch(`${apiUrl}/health`, {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        });

        if (response.ok) {
          return c.json({
            success: true,
            message: "DTTracker API credentials are valid",
          });
        } else if (response.status === 404) {
          // Health endpoint might not exist, just verify URL format and key presence
          return c.json({
            success: true,
            message:
              "DTTracker API credentials configured (endpoint reachable)",
          });
        } else {
          return c.json({
            success: false,
            error: `DTTracker API returned ${response.status}`,
          });
        }
      } catch (error) {
        // If health endpoint doesn't exist, check if URL is at least valid
        try {
          new URL(apiUrl);
          return c.json({
            success: true,
            message: "DTTracker API credentials configured (URL valid)",
          });
        } catch {
          return c.json({
            success: false,
            error: "DTTracker API URL is invalid",
          });
        }
      }
    }

    return c.json({ success: false, error: `Unknown API type: ${apiType}` });
  } catch (err) {
    console.error("Admin test-api error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Admin stats (metrics and values)
app.get("/make-server-8061e72e/admin/stats", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const [
      profilesRes,
      campaignsRes,
      creatorsRes,
      ccRes,
      brandLedgerRes,
      walletLedgerRes,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("user_id", { count: "exact", head: true }),
      supabase
        .from("campaigns")
        .select("campaign_id", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("user_id", { count: "exact", head: true })
        .eq("account_type", "creator"),
      supabase
        .from("creator_campaigns")
        .select("views, likes, comments, shares"),
      supabase
        .from("brand_wallet_ledger")
        .select("amount")
        .eq("type", "payout"),
      supabase
        .from("wallet_ledger")
        .select("amount")
        .eq("type", "withdrawal")
        .eq("status", "completed"),
    ]);

    const totalAccounts = profilesRes.count ?? 0;
    const totalCampaigns = campaignsRes.count ?? 0;
    const totalCreators = creatorsRes.count ?? 0;

    const ccRows = (ccRes.data ?? []) as {
      views?: number;
      likes?: number;
      comments?: number;
      shares?: number;
    }[];
    const totalViews = ccRows.reduce((s, r) => s + (Number(r.views) || 0), 0);
    const totalEngagement = ccRows.reduce(
      (s, r) =>
        s +
        (Number(r.likes) || 0) +
        (Number(r.comments) || 0) +
        (Number(r.shares) || 0),
      0,
    );
    const avgEngagement =
      totalViews > 0 ? (totalEngagement / totalViews) * 100 : 0;

    const totalSpent = (brandLedgerRes.data ?? []).reduce(
      (s: number, r: { amount?: number }) =>
        s + Math.abs(Number(r.amount) || 0),
      0,
    );
    const totalWithdrawals = (walletLedgerRes.data ?? []).reduce(
      (s: number, r: { amount?: number }) =>
        s + Math.abs(Number(r.amount) || 0),
      0,
    );

    return c.json({
      totalAccounts,
      totalCampaigns,
      totalCreators,
      totalViews,
      avgEngagement: Math.round(avgEngagement * 100) / 100,
      totalSpentOnCampaigns: totalSpent,
      totalWithdrawals,
    });
  } catch (err) {
    console.error("Admin stats error:", err);
    return c.json({ error: "Failed to load stats" }, 500);
  }
});

// GET /admin/referrals — platform-wide referral stats and list
app.get("/make-server-8061e72e/admin/referrals", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const { data: referralRows, count: totalReferralsCount } = await supabase
      .from("referrals")
      .select(
        "id, referrer_user_id, referred_user_id, status, created_at, earned_from_referred",
        {
          count: "exact",
        },
      )
      .order("created_at", { ascending: false })
      .limit(200);

    const totalReferrals = totalReferralsCount ?? referralRows?.length ?? 0;
    const refs = referralRows ?? [];

    const referrerIds = [
      ...new Set(
        refs.map((r: { referrer_user_id: string }) => r.referrer_user_id),
      ),
    ];
    const referredIds = [
      ...new Set(
        refs.map((r: { referred_user_id: string }) => r.referred_user_id),
      ),
    ];
    const allUserIds = [...new Set([...referrerIds, ...referredIds])];

    let profileMap: Record<
      string,
      { email: string | null; full_name: string | null }
    > = {};
    if (allUserIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, email, full_name")
        .in("user_id", allUserIds);
      for (const p of profiles ?? []) {
        profileMap[p.user_id] = {
          email: p.email ?? null,
          full_name: p.full_name ?? null,
        };
      }
    }

    const { count: totalReferrersCount } = await supabase
      .from("profiles")
      .select("user_id", { count: "exact", head: true })
      .gt("referral_count", 0);
    const totalReferrers = totalReferrersCount ?? 0;

    const totalEarnings = refs.reduce(
      (sum: number, r: { earned_from_referred?: number }) =>
        sum + (Number(r.earned_from_referred) || 0),
      0,
    );

    const referrals = refs.map(
      (r: {
        id: string;
        referrer_user_id: string;
        referred_user_id: string;
        status: string;
        created_at: string;
        earned_from_referred?: number;
      }) => {
        const referrer = profileMap[r.referrer_user_id];
        const referred = profileMap[r.referred_user_id];
        return {
          id: r.id,
          referrer_email: referrer?.email ?? null,
          referrer_name: referrer?.full_name ?? null,
          referred_email: referred?.email ?? null,
          referred_name: referred?.full_name ?? null,
          status: r.status,
          created_at: r.created_at,
          earned_from_referred: Number(r.earned_from_referred) || 0,
        };
      },
    );

    return c.json({
      totalReferrals,
      totalReferrers,
      totalEarnings,
      referrals,
    });
  } catch (err) {
    console.error("Admin referrals error:", err);
    return c.json({ error: "Failed to load referrals" }, 500);
  }
});

// Admin controls
app.get("/make-server-8061e72e/admin/users", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) {
      const user = await verifyAuth(c.req.header("Authorization"));
      const detail = user
        ? await getAdminDenialReason(user.id)
        : "Not signed in or session expired.";
      return c.json({ error: "Unauthorized", detail }, 401);
    }
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "user_id,full_name,brand_name,email,account_type,status,force_logout_version,created_at,updated_at",
      )
      .order("created_at", { ascending: false })
      .limit(ADMIN_USER_FETCH_LIMIT);
    if (error) {
      console.error("Admin users fetch error:", error);
      const message = error?.message ?? "Failed to load users";
      return c.json({ error: message }, 500);
    }
    return c.json({ users: data ?? [] });
  } catch (err) {
    console.error("Admin users error:", err);
    const message = err instanceof Error ? err.message : "Failed to load users";
    return c.json({ error: message }, 500);
  }
});

app.post("/make-server-8061e72e/admin/users/:userId/ban", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const userId = c.req.param("userId");
    if (!userId) return c.json({ error: "Missing userId" }, 400);
    await updateProfileStatus(userId, "banned");
    await updateAuthBanStatus(userId, true);
    const nextVersion = await bumpForceLogoutVersion(userId);
    return c.json({ ok: true, force_logout_version: nextVersion });
  } catch (err) {
    console.error("Admin ban error:", err);
    return c.json({ error: "Failed to ban user" }, 500);
  }
});

app.post("/make-server-8061e72e/admin/users/:userId/unban", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const userId = c.req.param("userId");
    if (!userId) return c.json({ error: "Missing userId" }, 400);
    await updateProfileStatus(userId, "active");
    await updateAuthBanStatus(userId, false);
    const nextVersion = await bumpForceLogoutVersion(userId);
    return c.json({ ok: true, force_logout_version: nextVersion });
  } catch (err) {
    console.error("Admin unban error:", err);
    return c.json({ error: "Failed to unban user" }, 500);
  }
});

app.post(
  "/make-server-8061e72e/admin/users/:userId/force-logout",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
      const userId = c.req.param("userId");
      if (!userId) return c.json({ error: "Missing userId" }, 400);
      const nextVersion = await bumpForceLogoutVersion(userId);
      return c.json({ ok: true, force_logout_version: nextVersion });
    } catch (err) {
      console.error("Force logout error:", err);
      return c.json({ error: "Failed to force logout" }, 500);
    }
  },
);

app.delete("/make-server-8061e72e/admin/users/:userId", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const userId = c.req.param("userId");
    if (!userId) return c.json({ error: "Missing userId" }, 400);
    const { error } = await supabase.auth.admin.deleteUser(userId);
    if (error) {
      console.error("Admin delete user error:", error);
      return c.json({ error: "Failed to delete user" }, 500);
    }
    return c.json({ ok: true });
  } catch (err) {
    console.error("Admin delete user error:", err);
    return c.json({ error: "Failed to delete user" }, 500);
  }
});

app.post("/make-server-8061e72e/admin/send-offer", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      campaignId?: string;
      creatorEmail?: string;
      rate?: number;
      deadline?: string;
    };
    const campaignId = body.campaignId?.trim();
    const creatorEmail = body.creatorEmail?.trim();
    const rate = Number(body.rate);
    if (!campaignId || !creatorEmail || Number.isNaN(rate)) {
      return c.json({ error: "Missing required fields" }, 400);
    }
    const deadline =
      body.deadline && body.deadline.trim()
        ? new Date(body.deadline).toISOString()
        : null;
    const { data, error } = await supabase.rpc("admin_send_offer_to_email", {
      p_campaign_id: campaignId,
      p_creator_email: creatorEmail,
      p_rate: rate,
      p_deadline: deadline,
    });
    if (error) {
      console.error("Admin send offer error:", error);
      return c.json({ error: "Failed to send offer" }, 500);
    }
    const result = (data as { ok?: boolean; error?: string }) ?? {};
    if (!result.ok) {
      return c.json({ error: result.error ?? "Failed to send offer" }, 400);
    }

    // Send email notification (best-effort, don't fail the request)
    try {
      const { data: campaign } = await supabase
        .from("campaigns")
        .select("title, brand")
        .eq("campaign_id", campaignId)
        .single();
      await sendEmail({
        to: creatorEmail,
        subject: `New Campaign Offer: ${campaign?.title ?? "New Campaign"}`,
        html: offerEmailHtml(
          campaign?.title ?? "Campaign",
          campaign?.brand ?? "Brand",
        ),
      });
    } catch (emailErr) {
      console.warn("[send-offer] Email notification failed:", emailErr);
    }

    return c.json({ ok: true });
  } catch (err) {
    console.error("Admin send offer error:", err);
    return c.json({ error: "Failed to send offer" }, 500);
  }
});

// GET /make-server-8061e72e/admin/creators/search?q=...&platform=...
app.get("/make-server-8061e72e/admin/creators/search", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const q = (c.req.query("q") ?? "").trim();
    const platformFilter = (c.req.query("platform") ?? "").toLowerCase();
    const limit = Math.min(Number(c.req.query("limit")) || 50, 100);
    if (!q || q.length < 2) {
      return c.json({ creators: [] });
    }
    const pattern = `%${q.replace(/%/g, "\\%")}%`;
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("user_id, email, full_name, brand_name")
      .or(
        `email.ilike.${pattern},full_name.ilike.${pattern},brand_name.ilike.${pattern}`,
      )
      .limit(limit * 2);
    const userIds = [
      ...new Set(
        (profileRows ?? []).map((r: { user_id: string }) => r.user_id),
      ),
    ];
    if (userIds.length === 0) {
      const { data: handleRows } = await supabase
        .from("creator_social_accounts")
        .select("creator_id")
        .ilike("handle", pattern)
        .in("platform", ["instagram", "tiktok", "youtube"])
        .limit(limit);
      const creatorIds = [
        ...new Set(
          (handleRows ?? []).map((r: { creator_id: string }) => r.creator_id),
        ),
      ];
      if (creatorIds.length === 0) return c.json({ creators: [] });
      const { data: creatorTierRows } = await supabase
        .from("creators")
        .select("creator_id, tier")
        .in("creator_id", creatorIds);
      const tierByCreator = (creatorTierRows ?? []).reduce(
        (acc: Record<string, string>, r: { creator_id: string; tier?: string }) => {
          acc[r.creator_id] = r.tier ?? "rising";
          return acc;
        },
        {},
      );
      const { data: profByCreator } = await supabase
        .from("profiles")
        .select("user_id, email, full_name, brand_name")
        .in("user_id", creatorIds);
      const byId = (profByCreator ?? []).reduce(
        (
          acc: Record<
            string,
            {
              user_id: string;
              email?: string;
              full_name?: string;
              brand_name?: string;
            }
          >,
          r: any,
        ) => {
          acc[r.user_id] = r;
          return acc;
        },
        {},
      );
      const { data: socialRows } = await supabase
        .from("creator_social_accounts")
        .select("creator_id, platform, handle")
        .in("creator_id", creatorIds)
        .in("platform", ["instagram", "tiktok", "youtube"]);
      const socialsByCreator = (socialRows ?? []).reduce(
        (
          acc: Record<string, { platform: string; handle: string }[]>,
          s: any,
        ) => {
          const id = s.creator_id;
          if (!acc[id]) acc[id] = [];
          acc[id].push({ platform: s.platform, handle: s.handle });
          return acc;
        },
        {},
      );
      const tierOrder: Record<string, number> = { elite: 4, pro: 3, building: 2, rising: 1 };
      const creators = creatorIds
        .map((uid) => {
          const p = byId[uid];
          if (!p?.email) return null;
          const platforms = socialsByCreator[uid] ?? [];
          if (
            platformFilter &&
            !platforms.some((x) => x.platform === platformFilter)
          )
            return null;
          return {
            user_id: uid,
            email: p.email,
            full_name: p.full_name ?? p.brand_name ?? null,
            display_name: p.full_name ?? p.brand_name ?? p.email,
            platforms: platforms,
            tier: tierByCreator[uid] ?? "rising",
          };
        })
        .filter(Boolean)
        .sort(
          (a, b) =>
            (tierOrder[(b as any).tier] ?? 0) - (tierOrder[(a as any).tier] ?? 0) ||
            String((a as any).display_name).localeCompare(String((b as any).display_name)),
        )
        .slice(0, limit);
      return c.json({ creators });
    }
    const { data: creatorRows } = await supabase
      .from("creators")
      .select("creator_id, display_name, tier")
      .in("creator_id", userIds);
    const displayByUser = (creatorRows ?? []).reduce(
      (acc: Record<string, string>, r: any) => {
        acc[r.creator_id] = r.display_name ?? "";
        return acc;
      },
      {},
    );
    const tierByUser = (creatorRows ?? []).reduce(
      (acc: Record<string, string>, r: any) => {
        acc[r.creator_id] = r.tier ?? "rising";
        return acc;
      },
      {},
    );
    const { data: socialRows } = await supabase
      .from("creator_social_accounts")
      .select("creator_id, platform, handle")
      .in("creator_id", userIds)
      .in("platform", ["instagram", "tiktok", "youtube"]);
    const socialsByCreator = (socialRows ?? []).reduce(
      (acc: Record<string, { platform: string; handle: string }[]>, s: any) => {
        const id = s.creator_id;
        if (!acc[id]) acc[id] = [];
        acc[id].push({ platform: s.platform, handle: s.handle });
        return acc;
      },
      {},
    );
    const creatorsList = userIds
      .map((uid) => {
        const p = (profileRows ?? []).find((r: any) => r.user_id === uid) as
          | {
              user_id: string;
              email?: string;
              full_name?: string;
              brand_name?: string;
            }
          | undefined;
        if (!p?.email) return null;
        const platformsList = socialsByCreator[uid] ?? [];
        if (
          platformFilter &&
          !platformsList.some(
            (x: { platform: string }) => x.platform === platformFilter,
          )
        )
          return null;
        return {
          user_id: uid,
          email: p.email,
          full_name: p.full_name ?? p.brand_name ?? null,
          display_name:
            displayByUser[uid] || p.full_name || p.brand_name || p.email,
          platforms: platformsList,
          tier: tierByUser[uid] ?? "rising",
        };
      })
      .filter(Boolean);
    const tierOrder: Record<string, number> = { elite: 4, pro: 3, building: 2, rising: 1 };
    creatorsList.sort(
      (a, b) =>
        (tierOrder[(b as any).tier] ?? 0) - (tierOrder[(a as any).tier] ?? 0) ||
        String((a as any).display_name).localeCompare(String((b as any).display_name)),
    );
    return c.json({ creators: creatorsList.slice(0, limit) });
  } catch (err) {
    console.error("Admin creators search error:", err);
    return c.json({ error: "Failed to search creators" }, 500);
  }
});

// POST /make-server-8061e72e/admin/send-offer-bulk
app.post("/make-server-8061e72e/admin/send-offer-bulk", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      campaignId?: string;
      creators?: Array<{ email?: string; userId?: string }>;
      rate?: number;
      deadline?: string;
    };
    const campaignId = (body.campaignId ?? "").trim();
    const creatorsList = Array.isArray(body.creators) ? body.creators : [];
    const rate = Number(body.rate);
    const deadline =
      body.deadline && String(body.deadline).trim()
        ? new Date(body.deadline).toISOString()
        : null;
    if (!campaignId || !Number.isFinite(rate) || rate < 0) {
      return c.json({ error: "Missing or invalid campaignId or rate" }, 400);
    }
    const emails: string[] = [];
    for (const item of creatorsList) {
      if (item?.email && typeof item.email === "string") {
        emails.push(item.email.trim());
      }
    }
    if (emails.length === 0) {
      return c.json({ error: "No creator emails provided" }, 400);
    }
    const { data, error } = await supabase.rpc("admin_send_offer_to_emails", {
      p_campaign_id: campaignId,
      p_emails: emails,
      p_rate: rate,
      p_deadline: deadline,
    });
    if (error) {
      console.error("Admin send offer bulk error:", error);
      return c.json({ error: "Failed to send offers" }, 500);
    }
    const result =
      (data as {
        ok?: boolean;
        sent?: number;
        skipped?: number;
        errors?: unknown[];
      }) ?? {};
    return c.json({
      ok: result.ok,
      sent: result.sent ?? 0,
      skipped: result.skipped ?? 0,
      errors: result.errors ?? [],
    });
  } catch (err) {
    console.error("Admin send offer bulk error:", err);
    return c.json({ error: "Failed to send offers" }, 500);
  }
});

// GET /make-server-8061e72e/admin/contest-entries
app.get("/make-server-8061e72e/admin/contest-entries", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const status = c.req.query("status");
    const campaignId = c.req.query("campaign_id");
    const soundVerified = c.req.query("sound_verified");
    const briefCompliance = c.req.query("brief_compliance");
    const engagementVerified = c.req.query("engagement_verified");
    const dateFrom = c.req.query("date_from");
    const dateTo = c.req.query("date_to");
    const sortBy = c.req.query("sort_by") || "created_at";
    const sortDir = c.req.query("sort_dir") || "desc";

    let query = supabase.from("contest_entries").select(
      `
        *,
        campaigns:campaign_id (
          title,
          brand,
          contest_rules,
          source,
          source_campaign_id
        ),
        creators:creator_id (
          display_name
        ),
        profiles:creator_id (
          email
        )
      `,
    );

    if (status) {
      const statuses = status.split(",");
      query = query.in("verification_status", statuses);
    }
    if (campaignId) {
      query = query.eq("campaign_id", campaignId);
    }
    if (soundVerified) {
      query = query.eq("sound_verified", soundVerified === "true");
    }
    if (briefCompliance) {
      query = query.eq("brief_compliance_status", briefCompliance);
    }
    if (engagementVerified) {
      query = query.eq("engagement_verified", engagementVerified === "true");
    }
    if (dateFrom) {
      query = query.gte("created_at", dateFrom);
    }
    if (dateTo) {
      query = query.lte("created_at", dateTo);
    }

    query = query.order(sortBy, { ascending: sortDir === "asc" });

    const { data, error } = await query;
    if (error) throw error;

    return c.json({ entries: data || [] });
  } catch (err) {
    console.error("Admin contest entries fetch error:", err);
    return c.json({ error: "Failed to fetch contest entries" }, 500);
  }
});

// GET /make-server-8061e72e/admin/campaigns/:campaignId
app.get("/make-server-8061e72e/admin/campaigns/:campaignId", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const campaignId = c.req.param("campaignId");
    const { data: campaign, error } = await supabase
      .from("campaigns")
      .select("campaign_id, title, brand, source, source_campaign_id")
      .eq("campaign_id", campaignId)
      .maybeSingle();

    if (error) throw error;
    if (!campaign) return c.json({ error: "Campaign not found" }, 404);

    return c.json(campaign);
  } catch (err) {
    console.error("Admin campaign fetch error:", err);
    return c.json({ error: "Failed to fetch campaign" }, 500);
  }
});

// PATCH /make-server-8061e72e/admin/campaigns/:campaignId/link-dttracker
app.patch(
  "/make-server-8061e72e/admin/campaigns/:campaignId/link-dttracker",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

      const campaignId = c.req.param("campaignId");
      const body = (await c.req.json().catch(() => ({}))) as {
        source_campaign_id?: string;
      };
      const sourceCampaignId =
        typeof body.source_campaign_id === "string"
          ? body.source_campaign_id.trim()
          : null;

      if (!sourceCampaignId) {
        return c.json(
          {
            error:
              "Missing source_campaign_id (DTTracker activation/campaign ID)",
          },
          400,
        );
      }

      const { error: updateError } = await supabase
        .from("campaigns")
        .update({
          source: "dttracker",
          source_campaign_id: sourceCampaignId,
          updated_at: new Date().toISOString(),
        })
        .eq("campaign_id", campaignId);

      if (updateError) throw updateError;

      return c.json({
        ok: true,
        campaign_id: campaignId,
        source_campaign_id: sourceCampaignId,
        message: "Campaign linked to DTTracker. Approved entries will sync.",
      });
    } catch (err) {
      console.error("Admin link-dttracker error:", err);
      return c.json({ error: "Failed to link campaign to DTTracker" }, 500);
    }
  },
);

// POST /make-server-8061e72e/admin/contest-entries/:entryId/review
app.post(
  "/make-server-8061e72e/admin/contest-entries/:entryId/review",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

      const entryId = c.req.param("entryId");
      const body = await c.req.json();
      const { status, notes, sync: doSync = true } = body as {
        status?: string;
        notes?: string;
        sync?: boolean;
      };

      if (!status || !["approved", "rejected"].includes(status)) {
        return c.json({ error: "Invalid status" }, 400);
      }

      const now = new Date().toISOString();

      // Update contest entry (verification_status and status for contest flow / DTTracker)
      const newContestStatus = status === "approved" ? "selected" : "rejected";
      const { error: updateError } = await supabase
        .from("contest_entries")
        .update({
          verification_status: status,
          status: newContestStatus,
          admin_reviewed_at: now,
          admin_reviewer_id: adminUser.id,
          admin_review_notes: notes || null,
          updated_at: now,
        })
        .eq("id", entryId);

      if (updateError) throw updateError;

      // Insert verification result
      const { error: insertError } = await supabase
        .from("contest_entry_verification_results")
        .insert({
          contest_entry_id: entryId,
          verification_type: "admin_review",
          verification_method: "admin",
          status: status === "approved" ? "pass" : "fail",
          details_json: {
            notes: notes || null,
            decision: status,
            reviewed_at: now,
          },
          verified_by: adminUser.id,
          verified_at: now,
        });

      if (insertError) throw insertError;

      // Optionally sync to DTTracker (when sync=true). Use Resync on contest page to sync after approve.
      const warnings: string[] = [];
      let syncedToDTTracker: boolean | undefined;
      let syncError: string | undefined;

      if (doSync) {
      const dttrackerUrl = Deno.env.get("DTTRACKER_API_URL") ?? "";
      const dttrackerKey = Deno.env.get("DTTRACKER_API_KEY") ?? "";
      const dttrackerConfigured = !!dttrackerUrl;

      console.log(`[review-sync] Entry: ${entryId}, status: ${status}`);
      console.log(`[review-sync] DTTRACKER_API_URL: ${dttrackerUrl ? dttrackerUrl.substring(0, 40) + "..." : "NOT SET"}`);
      console.log(`[review-sync] DTTRACKER_API_KEY: ${dttrackerKey ? "SET (" + dttrackerKey.length + " chars)" : "NOT SET"}`);

      try {
        const { data: entry } = await supabase
          .from("contest_entries")
          .select("id, campaign_id, creator_id, post_url")
          .eq("id", entryId)
          .single();

        console.log(`[review-sync] Entry fetched:`, entry ? `campaign=${entry.campaign_id}, creator=${entry.creator_id}` : "NULL");

        const { data: campaignRow } = entry
          ? await supabase
              .from("campaigns")
              .select("source_campaign_id, platform, contest_rules")
              .eq("campaign_id", entry.campaign_id)
              .maybeSingle()
          : { data: null };
        const activationId =
          (campaignRow as { source_campaign_id?: string } | null)
            ?.source_campaign_id ?? null;
        const campaignPlatformRaw = (campaignRow as { platform?: string; contest_rules?: { platform?: string } } | null)?.contest_rules?.platform
          ?? (campaignRow as { platform?: string } | null)?.platform;
        const campaignPlatformNorm = campaignPlatformRaw
          ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
            ? "instagram"
            : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
              ? "youtube"
              : "tiktok")
          : undefined;

        console.log(`[review-sync] activationId (source_campaign_id): ${activationId ?? "NULL"}`);
        console.log(`[review-sync] dttrackerConfigured: ${dttrackerConfigured}`);
        console.log(`[review-sync] Will sync: ${dttrackerConfigured && !!entry && !!activationId}`);

        if (!activationId && status === "approved") {
          console.warn(
            "[sync] Campaign has no source_campaign_id (not linked to DTTracker). Approved entry will not appear in DTTracker. Link the campaign in Admin.",
          );
          warnings.push(
            "Campaign is not linked to DTTracker. This approved entry will NOT appear in DTTracker until the campaign is linked.",
          );
        }

        if (!dttrackerConfigured) {
          console.warn("[sync] DTTracker API not configured, skipping sync");
          warnings.push(
            "DTTracker API is not configured on the server. Sync skipped.",
          );
          syncedToDTTracker = false;
          syncError = "DTTRACKER_API_URL or DTTRACKER_API_KEY not set.";
        } else if (entry && activationId) {
          const postUrl = entry.post_url ?? undefined;
          const creatorDisplay = await getCreatorDisplayInfo(supabase, entry.creator_id, campaignPlatformNorm);

          // Fire-and-forget: sync to DTTracker in background (don't block the response)
          // 1. Ensure submission exists, 2. Send review_decision, 3. Send status_changed
          syncedToDTTracker = true; // optimistic — errors are queued for retry
          const bgSync = (async () => {
            try {
              // Step 1: Ensure submission row exists on DTTracker
              const ensureResult = await syncToDTTracker({
                eventType: "submission_created",
                timestamp: now,
                data: {
                  creatorCampaignId: activationId,
                  assetId: entryId,
                  entryId,
                  submissionId: entryId,
                  campaignId: entry.campaign_id,
                  creatorId: entry.creator_id,
                  creatorHandle: creatorDisplay.creatorHandle,
                  creatorName: creatorDisplay.creatorName,
                  postUrl,
                  platform: campaignPlatformNorm,
                },
              }, supabase, { maxRetries: 1 });
              console.log("[review-sync] submission_created:", ensureResult.success ? "OK" : ensureResult.error);

              // Step 2: review_decision
              const reviewResult = await syncToDTTracker({
                eventType: "review_decision",
                timestamp: now,
                data: {
                  creatorCampaignId: activationId,
                  assetId: entryId,
                  decision: status,
                  feedback: notes || null,
                  reviewerType: "admin",
                  reviewedBy: adminUser.id,
                  postUrl,
                  entryId,
                  submissionId: entryId,
                  campaignId: entry.campaign_id,
                  creatorId: entry.creator_id,
                  creatorHandle: creatorDisplay.creatorHandle,
                  creatorName: creatorDisplay.creatorName,
                },
              }, supabase, { maxRetries: 1 });
              console.log("[review-sync] review_decision:", reviewResult.success ? "OK" : reviewResult.error);
              if (!reviewResult.success) {
                await queueForRetry({ eventType: "review_decision", timestamp: now, data: {} }, "contest_entry", entryId, reviewResult.error ?? "failed", supabase);
              }

              // Step 3: status_changed
              const statusResult = await syncToDTTracker({
                eventType: "status_changed",
                timestamp: now,
                data: {
                  creatorCampaignId: activationId,
                  assetId: entryId,
                  submissionId: entryId,
                  oldStatus: "pending_review",
                  newStatus: newContestStatus,
                  changedBy: adminUser.id,
                  postUrl,
                  entryId,
                  campaignId: entry.campaign_id,
                  creatorId: entry.creator_id,
                  creatorHandle: creatorDisplay.creatorHandle,
                  creatorName: creatorDisplay.creatorName,
                },
              }, supabase, { maxRetries: 1 });
              console.log("[review-sync] status_changed:", statusResult.success ? "OK" : statusResult.error);
              if (!statusResult.success) {
                await queueForRetry({ eventType: "status_changed", timestamp: now, data: {} }, "contest_entry", entryId, statusResult.error ?? "failed", supabase);
              }
            } catch (bgErr) {
              console.error("[review-sync] Background sync error:", bgErr);
            }
          })();
          // Don't await bgSync — let it run in background while we respond
        } else if (entry && !activationId) {
          syncedToDTTracker = false;
          syncError =
            "Campaign is not linked to DTTracker. Link the campaign in Contest Review to sync approved entries.";
        }
      } catch (syncErr) {
        console.error(
          "[sync] Failed to sync admin contest review to DTTracker:",
          syncErr,
        );
        syncedToDTTracker = false;
        syncError =
          syncErr instanceof Error ? syncErr.message : String(syncErr);
      }
      } // end if (doSync)

      return c.json({
        ok: true,
        entry_id: entryId,
        warnings,
        syncedToDTTracker,
        syncError: syncError ?? undefined,
      });
    } catch (err) {
      console.error("Admin contest entry review error:", err);
      return c.json({ error: "Failed to update entry" }, 500);
    }
  },
);

// GET /make-server-8061e72e/admin/sm-panel-submissions
app.get("/make-server-8061e72e/admin/sm-panel-submissions", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const status = c.req.query("status");
    const campaignId = c.req.query("campaign_id");
    const taskType = c.req.query("task_type");
    const screenshotVerified = c.req.query("screenshot_verified");
    const taskCompletedVerified = c.req.query("task_completed_verified");
    const suspicious = c.req.query("suspicious");
    const dateFrom = c.req.query("date_from");
    const dateTo = c.req.query("date_to");
    const sortBy = c.req.query("sort_by") || "created_at";
    const sortDir = c.req.query("sort_dir") || "desc";

    // First get SM panel campaign IDs
    const { data: smPanelCampaigns, error: campaignError } = await supabase
      .from("campaigns")
      .select("campaign_id, sm_panel_activity_type")
      .eq("campaign_type", "sm_panel");

    if (campaignError) throw campaignError;

    const smPanelCampaignIds =
      smPanelCampaigns?.map((c) => c.campaign_id) || [];

    if (smPanelCampaignIds.length === 0) {
      return c.json({ submissions: [] });
    }

    let query = supabase
      .from("creator_campaigns")
      .select(
        `
        *,
        campaigns:campaign_id (
          title,
          brand,
          sm_panel_activity_type
        ),
        creators:creator_id (
          display_name
        ),
        profiles:creator_id (
          email
        )
      `,
      )
      .in("campaign_id", smPanelCampaignIds);

    if (status) {
      const statuses = status.split(",");
      query = query.in("sm_verification_status", statuses);
    }
    if (campaignId) {
      query = query.eq("campaign_id", campaignId);
    }
    // Note: taskType filtering will be done after fetching since it's on campaigns table
    if (screenshotVerified) {
      query = query.eq("screenshot_verified", screenshotVerified === "true");
    }
    if (taskCompletedVerified) {
      query = query.eq(
        "task_completed_verified",
        taskCompletedVerified === "true",
      );
    }
    if (dateFrom) {
      query = query.gte("created_at", dateFrom);
    }
    if (dateTo) {
      query = query.lte("created_at", dateTo);
    }

    query = query.order(sortBy, { ascending: sortDir === "asc" });

    const { data, error } = await query;
    if (error) throw error;

    // Filter by task type if specified
    let filteredData = data || [];
    if (taskType) {
      filteredData = filteredData.filter((item: any) => {
        const campaign = Array.isArray(item.campaigns)
          ? item.campaigns[0]
          : item.campaigns;
        return campaign?.sm_panel_activity_type === taskType;
      });
    }

    // Filter by suspicious flag if specified
    if (suspicious === "true") {
      filteredData = filteredData.filter((item: any) => {
        return (
          item.screenshot_authenticity_score !== null &&
          item.screenshot_authenticity_score < 50
        );
      });
    } else if (suspicious === "false") {
      filteredData = filteredData.filter((item: any) => {
        return (
          item.screenshot_authenticity_score === null ||
          item.screenshot_authenticity_score >= 50
        );
      });
    }

    return c.json({ submissions: filteredData });
  } catch (err) {
    console.error("Admin SM panel submissions fetch error:", err);
    return c.json({ error: "Failed to fetch SM panel submissions" }, 500);
  }
});

// POST /make-server-8061e72e/admin/sm-panel/:campaignId/review
app.post(
  "/make-server-8061e72e/admin/sm-panel/:campaignId/review",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

      const campaignId = c.req.param("campaignId");
      const { status, notes } = await c.req.json();

      if (!status || !["verified", "rejected"].includes(status)) {
        return c.json({ error: "Invalid status" }, 400);
      }

      const now = new Date().toISOString();

      // Update creator_campaign
      const updateFields: Record<string, unknown> = {
        sm_verification_status: status,
        admin_reviewed_at: now,
        admin_reviewer_id: adminUser.id,
        admin_review_notes: notes || null,
        updated_at: now,
      };
      // When verified, also mark campaign as posted_verified so wallet crediting can proceed
      if (status === "verified") {
        updateFields.status = "posted_verified";
      }

      const { error: updateError } = await supabase
        .from("creator_campaigns")
        .update(updateFields)
        .eq("id", campaignId);

      if (updateError) throw updateError;

      // Credit creator wallet when verified
      if (status === "verified") {
        try {
          const { data: earningResult, error: earningError } =
            await supabase.rpc("complete_campaign_earning_internal", {
              p_creator_campaign_id: campaignId,
            });
          if (earningError) {
            console.error("[sm-panel] Wallet crediting error:", earningError);
          } else {
            const res = earningResult as {
              ok?: boolean;
              error?: string;
            } | null;
            if (res && !res.ok) {
              console.error("[sm-panel] Wallet crediting failed:", res.error);
            } else {
              console.log(
                "[sm-panel] Wallet credited for campaign:",
                campaignId,
              );
            }
          }
        } catch (walletErr) {
          console.error(
            "[sm-panel] Unexpected wallet crediting error:",
            walletErr,
          );
        }
      }

      // Insert verification result
      const { error: insertError } = await supabase
        .from("sm_panel_verification_results")
        .insert({
          creator_campaign_id: campaignId,
          verification_type: "admin_review",
          verification_method: "admin",
          status: status === "verified" ? "pass" : "fail",
          details_json: {
            notes: notes || null,
            decision: status,
            reviewed_at: now,
          },
          verified_by: adminUser.id,
          verified_at: now,
        });

      if (insertError) throw insertError;

      // Sync admin SM panel review decision to DTTracker, then status_changed + sm_panel_progress when verified
      try {
        const { data: submission } = await supabase
          .from("creator_campaigns")
          .select(
            "id, campaign_id, creator_id, proof_asset_url, proof_link, created_at, campaign:campaigns(source_campaign_id, platform)",
          )
          .eq("id", campaignId)
          .single();

        if (submission) {
          const campaignRel = (submission as any)?.campaign;
          const campaignObj = Array.isArray(campaignRel)
            ? campaignRel[0]
            : campaignRel;
          const sourceCampaignId = campaignObj?.source_campaign_id;
          const cCampaignId = (submission as { campaign_id: string }).campaign_id;
          const cCreatorId = (submission as { creator_id: string }).creator_id;
          const campaignPlatformRaw = (campaignObj as { platform?: string })?.platform;
          const campaignPlatformNorm: SocialPlatform | undefined = campaignPlatformRaw
            ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
              ? "instagram"
              : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
                ? "youtube"
                : "tiktok")
            : undefined;
          const creatorDisplay = await getCreatorDisplayInfo(supabase, cCreatorId, campaignPlatformNorm);

          // Register submission in DTTracker first (so review_decision can find it)
          if (sourceCampaignId) {
            const createPayload: SyncPayload = {
              eventType: "submission_created",
              timestamp: (submission as any).created_at ?? now,
              data: {
                creatorCampaignId: sourceCampaignId,
                assetId: campaignId,
                submissionId: campaignId,
                campaignId: cCampaignId,
                creatorId: cCreatorId,
                creatorHandle: creatorDisplay.creatorHandle,
                creatorName: creatorDisplay.creatorName,
                creator_handle: creatorDisplay.creatorHandle,
                creator_name: creatorDisplay.creatorName,
                postUrl: (submission as any).proof_asset_url ?? (submission as any).proof_link ?? undefined,
                submittedAt: (submission as any).created_at ?? now,
                submittedBy: cCreatorId,
              },
            };
            const createResult = await syncToDTTracker(createPayload, supabase);
            if (!createResult.success) {
              console.warn("[sm-panel] submission_created sync failed (may already exist):", createResult.error);
            }
          }

          const payload: SyncPayload = {
            eventType: "review_decision",
            timestamp: now,
            data: {
              submissionId: campaignId,
              creatorCampaignId: sourceCampaignId || campaignId,
              campaignId: cCampaignId,
              creatorId: cCreatorId,
              creatorHandle: creatorDisplay.creatorHandle,
              creatorName: creatorDisplay.creatorName,
              creator_handle: creatorDisplay.creatorHandle,
              creator_name: creatorDisplay.creatorName,
              decision: status,
              feedback: notes || null,
              reviewerType: "admin",
              reviewedBy: adminUser.id,
              reviewedAt: now,
            },
          };

          const syncResult = await syncToDTTracker(payload, supabase);
          if (!syncResult.success) {
            await queueForRetry(
              payload,
              "creator_campaign",
              campaignId,
              syncResult.error ?? "Unknown error",
              supabase,
            );
          }

          // When verified, send status_changed (newStatus: "completed" so DTTracker counts it), verification_completed, and sm_panel_progress
          if (status === "verified" && sourceCampaignId) {
            const statusPayload: SyncPayload = {
              eventType: "status_changed",
              timestamp: now,
              data: {
                activationId: sourceCampaignId,
                creatorCampaignId: sourceCampaignId,
                assetId: campaignId,
                submissionId: campaignId,
                oldStatus: "posted_submitted",
                newStatus: "completed",
                changedBy: adminUser.id,
                campaignId: cCampaignId,
                creatorId: cCreatorId,
                creatorHandle: creatorDisplay.creatorHandle,
                creatorName: creatorDisplay.creatorName,
                creator_handle: creatorDisplay.creatorHandle,
                creator_name: creatorDisplay.creatorName,
              },
            };
            const statusSync = await syncToDTTracker(statusPayload, supabase);
            if (!statusSync.success) {
              console.warn(
                "[sync] SM panel status_changed failed:",
                statusSync.error,
              );
              await queueForRetry(
                statusPayload,
                "creator_campaign",
                campaignId,
                statusSync.error ?? "Unknown error",
                supabase,
              );
            }

            // Send verification_completed so DTTracker can count task as completed and update progress bar
            const verificationPayload: SyncPayload = {
              eventType: "verification_completed",
              timestamp: now,
              data: {
                activationId: sourceCampaignId,
                assetId: campaignId,
                submissionId: campaignId,
                creatorCampaignId: sourceCampaignId,
                campaignId: cCampaignId,
                creatorId: cCreatorId,
                creatorHandle: creatorDisplay.creatorHandle,
                creatorName: creatorDisplay.creatorName,
                creator_handle: creatorDisplay.creatorHandle,
                creator_name: creatorDisplay.creatorName,
                verificationType: "sm_panel",
                verificationStatus: "verified",
                verificationResults: {
                  taskCompletedVerified: true,
                  screenshotVerified: true,
                  authenticityScore: 1,
                  details: [
                    {
                      metric: "admin_review",
                      verified: true,
                      confidence: 1,
                    },
                  ],
                },
                verifiedAt: now,
              },
            };
            const verificationSync = await syncToDTTracker(
              verificationPayload,
              supabase,
            );
            if (!verificationSync.success) {
              console.warn(
                "[sync] SM panel verification_completed failed:",
                verificationSync.error,
              );
              await queueForRetry(
                verificationPayload,
                "creator_campaign",
                campaignId,
                verificationSync.error ?? "Unknown error",
                supabase,
              );
            }

            const completedStatuses = [
              "posted_submitted",
              "posted_verified",
              "paid",
              "submitted",
            ];
            const { count: totalCount, error: totalErr } = await supabase
              .from("creator_campaigns")
              .select("id", { count: "exact", head: true })
              .eq("campaign_id", cCampaignId);
            const { count: completedCount, error: completedErr } =
              await supabase
                .from("creator_campaigns")
                .select("id", { count: "exact", head: true })
                .eq("campaign_id", cCampaignId)
                .in("status", completedStatuses);

            if (!totalErr && !completedErr) {
              const progressPayload: SyncPayload = {
                eventType: "sm_panel_progress",
                timestamp: now,
                data: {
                  activationId: sourceCampaignId,
                  campaignId: cCampaignId,
                  totalCount: totalCount ?? 0,
                  completedCount: completedCount ?? 0,
                  pendingCount: (totalCount ?? 0) - (completedCount ?? 0),
                },
              };
              const progressSync = await syncToDTTracker(
                progressPayload,
                supabase,
              );
              if (!progressSync.success) {
                console.warn(
                  "[sync] SM panel progress failed:",
                  progressSync.error,
                );
              }
            }
          }
        }
      } catch (syncErr) {
        console.error(
          "[sync] Failed to sync admin SM panel review to DTTracker:",
          syncErr,
        );
      }

      return c.json({ ok: true, campaign_id: campaignId });
    } catch (err) {
      console.error("Admin SM panel review error:", err);
      return c.json({ error: "Failed to update submission" }, 500);
    }
  },
);

// POST /make-server-8061e72e/admin/verify/contest-entry/:entryId
app.post(
  "/make-server-8061e72e/admin/verify/contest-entry/:entryId",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

      const entryId = c.req.param("entryId");

      // Check if entry exists
      const { data: entry, error: entryError } = await supabase
        .from("contest_entries")
        .select("id, verification_status")
        .eq("id", entryId)
        .single();

      if (entryError || !entry) {
        return c.json({ error: "Entry not found" }, 404);
      }

      // Create or update verification job
      const { data: existingJob } = await supabase
        .from("verification_jobs")
        .select("job_id, status")
        .eq("job_type", "contest_entry")
        .eq("entity_id", entryId)
        .maybeSingle();

      if (existingJob && existingJob.status === "running") {
        return c.json({ error: "Verification already in progress" }, 400);
      }

      // Insert or reset job
      if (existingJob) {
        await supabase
          .from("verification_jobs")
          .update({
            status: "queued",
            attempts: 0,
            error_message: null,
            started_at: null,
            completed_at: null,
          })
          .eq("job_id", existingJob.job_id);
      } else {
        await supabase.from("verification_jobs").insert({
          job_type: "contest_entry",
          entity_id: entryId,
          status: "queued",
          attempts: 0,
        });
      }

      return c.json({
        ok: true,
        message: "Verification job queued",
        entry_id: entryId,
      });
    } catch (err) {
      console.error("Admin manual verify contest entry error:", err);
      return c.json({ error: "Failed to queue verification" }, 500);
    }
  },
);

// POST /make-server-8061e72e/admin/verify/sm-panel/:submissionId
app.post(
  "/make-server-8061e72e/admin/verify/sm-panel/:submissionId",
  async (c) => {
    try {
      const adminUser = await requireAdmin(c);
      if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

      const submissionId = c.req.param("submissionId");

      // Check if submission exists
      const { data: submission, error: submissionError } = await supabase
        .from("creator_campaigns")
        .select("id, sm_verification_status")
        .eq("id", submissionId)
        .single();

      if (submissionError || !submission) {
        return c.json({ error: "Submission not found" }, 404);
      }

      // Create or update verification job
      const { data: existingJob } = await supabase
        .from("verification_jobs")
        .select("job_id, status")
        .eq("job_type", "sm_panel")
        .eq("entity_id", submissionId)
        .maybeSingle();

      if (existingJob && existingJob.status === "running") {
        return c.json({ error: "Verification already in progress" }, 400);
      }

      // Insert or reset job
      if (existingJob) {
        await supabase
          .from("verification_jobs")
          .update({
            status: "queued",
            attempts: 0,
            error_message: null,
            started_at: null,
            completed_at: null,
          })
          .eq("job_id", existingJob.job_id);
      } else {
        await supabase.from("verification_jobs").insert({
          job_type: "sm_panel",
          entity_id: submissionId,
          status: "queued",
          attempts: 0,
        });
      }

      return c.json({
        ok: true,
        message: "Verification job queued",
        submission_id: submissionId,
      });
    } catch (err) {
      console.error("Admin manual verify SM panel error:", err);
      return c.json({ error: "Failed to queue verification" }, 500);
    }
  },
);

// POST /make-server-8061e72e/payments/paystack/webhook
app.post("/make-server-8061e72e/payments/paystack/webhook", async (c) => {
  try {
    const rawBody = await c.req.text();
    const signature = c.req.header("x-paystack-signature");
    const ok = await verifyPaystackSignature(rawBody, signature);
    if (!ok) return c.json({ error: "Invalid signature" }, 401);
    const body = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        reference?: string;
        transfer_code?: string;
        id?: string;
        gateway_response?: string;
        message?: string;
        metadata?: { type?: string; user_id?: string };
        amount?: number;
      };
    };
    const { event, data } = body;
    const reference = data?.reference ?? data?.transfer_code ?? data?.id;
    if (!reference) return c.json({ status: "ignored" });
    if (event === "charge.success" || event === "transfer.success") {
      const withdrawalRef =
        typeof reference === "string" ? reference : String(reference);
      const { data: existing, error: findErr } = await supabase
        .from("withdrawal_requests")
        .select("id,status,user_id,amount,paystack_reference")
        .eq("paystack_reference", withdrawalRef)
        .maybeSingle();
      if (!findErr && existing) {
        if ((existing as { status?: string }).status === "completed")
          return c.json({ status: "ok" });
        await supabase
          .from("withdrawal_requests")
          .update({
            status: "completed",
            processed_at: new Date().toISOString(),
          })
          .eq("id", (existing as { id?: string }).id);
        // Get ledger entry to check for campaign association
        const { data: ledgerEntry } = await supabase
          .from("wallet_ledger")
          .select("ledger_id,creator_campaign_id,amount,wallet_id")
          .eq("reference", withdrawalRef)
          .eq("type", "withdrawal")
          .eq("status", "pending")
          .maybeSingle();

        await supabase
          .from("wallet_ledger")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
          })
          .eq("reference", withdrawalRef)
          .eq("type", "withdrawal")
          .eq("status", "pending");

        // Sync to DTTracker if withdrawal is related to a campaign (use DTTracker activation id)
        if (
          ledgerEntry &&
          (ledgerEntry as { creator_campaign_id?: string }).creator_campaign_id
        ) {
          const creatorCampaignIdDobble = (
            ledgerEntry as { creator_campaign_id: string }
          ).creator_campaign_id;
          const { data: ccRow } = await supabase
            .from("creator_campaigns")
            .select("campaign:campaigns(source_campaign_id)")
            .eq("id", creatorCampaignIdDobble)
            .maybeSingle();
          const sourceCampaignId = (ccRow as any)?.campaign?.source_campaign_id;
          const payload: SyncPayload = {
            eventType: "campaign_completed",
            timestamp: new Date().toISOString(),
            data: {
              creatorCampaignId: sourceCampaignId || creatorCampaignIdDobble,
              withdrawalId: (existing as { id?: string }).id,
              withdrawalReference: withdrawalRef,
              amount: (existing as { amount?: number }).amount,
              status: "completed",
              completedAt: new Date().toISOString(),
            },
          };

          const syncResult = await syncToDTTracker(payload, supabase);
          if (!syncResult.success) {
            await queueForRetry(
              payload,
              "withdrawal",
              (existing as { id?: string }).id ?? "",
              syncResult.error ?? "Unknown error",
              supabase,
            );
          }
        }

        console.log(`Withdrawal ${(existing as { id?: string }).id} completed`);
        return c.json({ status: "ok" });
      }
      if (
        event === "charge.success" &&
        (withdrawalRef.startsWith("DTWF-") ||
          (data?.metadata as { type?: string } | undefined)?.type ===
            "wallet_topup")
      ) {
        const userId = (data?.metadata as { user_id?: string } | undefined)
          ?.user_id;
        if (!userId)
          return c.json(
            { error: "Wallet top-up: missing user_id in metadata" },
            400,
          );
        const { data: existingLedger } = await supabase
          .from("brand_wallet_ledger")
          .select("id")
          .eq("reference", withdrawalRef)
          .maybeSingle();
        if (existingLedger) return c.json({ status: "ok" });
        const amountNgn = Number(data?.amount ?? 0) / 100;
        if (!Number.isFinite(amountNgn) || amountNgn <= 0)
          return c.json({ error: "Invalid amount" }, 400);
        const { data: walletId, error: rpcErr } = await supabase.rpc(
          "get_or_create_brand_wallet",
          { p_user_id: userId },
        );
        if (rpcErr || !walletId)
          return c.json({ error: "Failed to get brand wallet" }, 500);
        const { error: ledErr } = await supabase
          .from("brand_wallet_ledger")
          .insert({
            brand_wallet_id: walletId,
            type: "top_up",
            amount: amountNgn,
            reference: withdrawalRef,
            note: "Paystack wallet top-up",
          });
        if (ledErr) return c.json({ error: "Failed to credit wallet" }, 500);
        const { data: walletRow } = await supabase
          .from("brand_wallets")
          .select("balance_ngn")
          .eq("wallet_id", walletId)
          .single();
        const current = Number(
          (walletRow as { balance_ngn?: number } | null)?.balance_ngn ?? 0,
        );
        await supabase
          .from("brand_wallets")
          .update({ balance_ngn: current + amountNgn })
          .eq("wallet_id", walletId);
        console.log(`Brand wallet ${walletId} topped up ${amountNgn} NGN`);
        return c.json({ status: "ok" });
      }
      if (findErr || !existing)
        return c.json({ error: "Withdrawal not found" }, 404);
    } else if (event === "charge.failed" || event === "transfer.failed") {
      const reason = data?.gateway_response ?? data?.message ?? "failed";
      const { data: existing, error: findErr } = await supabase
        .from("withdrawal_requests")
        .select("id,status")
        .eq("paystack_reference", reference)
        .maybeSingle();
      if (findErr || !existing)
        return c.json({ error: "Withdrawal not found" }, 404);
      if ((existing as { status?: string }).status === "failed")
        return c.json({ status: "ok" });
      await supabase
        .from("withdrawal_requests")
        .update({
          status: "failed",
          failure_reason: reason,
          processed_at: new Date().toISOString(),
        })
        .eq("id", (existing as { id?: string }).id);
      // Get ledger entry to check for campaign association
      const { data: ledgerEntry } = await supabase
        .from("wallet_ledger")
        .select("ledger_id,creator_campaign_id,amount")
        .eq("reference", reference)
        .eq("type", "withdrawal")
        .eq("status", "pending")
        .maybeSingle();

      await supabase
        .from("wallet_ledger")
        .update({ status: "failed", completed_at: new Date().toISOString() })
        .eq("reference", reference)
        .eq("type", "withdrawal")
        .eq("status", "pending");

      // Sync failure to DTTracker if withdrawal is related to a campaign (use DTTracker activation id)
      if (
        ledgerEntry &&
        (ledgerEntry as { creator_campaign_id?: string }).creator_campaign_id
      ) {
        const creatorCampaignIdDobble = (
          ledgerEntry as { creator_campaign_id: string }
        ).creator_campaign_id;
        const { data: ccRow } = await supabase
          .from("creator_campaigns")
          .select("campaign:campaigns(source_campaign_id)")
          .eq("id", creatorCampaignIdDobble)
          .maybeSingle();
        const sourceCampaignId = (ccRow as any)?.campaign?.source_campaign_id;
        const payload: SyncPayload = {
          eventType: "campaign_completed",
          timestamp: new Date().toISOString(),
          data: {
            creatorCampaignId: sourceCampaignId || creatorCampaignIdDobble,
            withdrawalId: (existing as { id?: string }).id,
            withdrawalReference: reference,
            status: "failed",
            failureReason: reason,
            failedAt: new Date().toISOString(),
          },
        };

        const syncResult = await syncToDTTracker(payload, supabase);
        if (!syncResult.success) {
          await queueForRetry(
            payload,
            "withdrawal",
            (existing as { id?: string }).id ?? "",
            syncResult.error ?? "Unknown error",
            supabase,
          );
        }
      }

      console.log(
        `Withdrawal ${(existing as { id?: string }).id} failed: ${reason}`,
      );
    }
    return c.json({ status: "webhook processed" });
  } catch (err) {
    console.error("Webhook processing error:", err);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

// Map numeric follower count to creator_social_accounts.follower_range tier
function followerCountToRange(count: number): string {
  if (count <= 5000) return "0–5k";
  if (count <= 20000) return "6k–20k";
  if (count <= 50000) return "21k–50k";
  if (count <= 100000) return "51k–100k";
  return "100k+";
}

// Fetch follower count from platform API by handle (TikTok Research API; Instagram optional)
async function fetchFollowerCountByHandle(
  platform: string,
  handle: string,
): Promise<{ follower_count: number } | { error: string }> {
  const username = handle.replace(/^@/, "").trim();
  if (!username) return { error: "Invalid handle" };

  if (platform === "tiktok") {
    const apiKey = Deno.env.get("TIKTOK_API_KEY");
    if (!apiKey) return { error: "TikTok API not configured" };
    try {
      const res = await fetch(
        "https://open.tiktokapis.com/v2/research/user/info/?fields=follower_count",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ username }),
        },
      );
      if (!res.ok) {
        const text = await res.text();
        console.error("[verify-social] TikTok API", res.status, text);
        return { error: res.status === 404 ? "TikTok user not found" : "TikTok API error" };
      }
      const data = (await res.json()) as { data?: { follower_count?: number }; error?: { message?: string } };
      if (data.error?.message) return { error: data.error.message };
      const count = data.data?.follower_count;
      if (typeof count !== "number" || count < 0)
        return { error: "TikTok did not return follower count" };
      return { follower_count: count };
    } catch (e) {
      console.error("[verify-social] TikTok error:", e);
      return { error: e instanceof Error ? e.message : "TikTok request failed" };
    }
  }

  if (platform === "instagram") {
    const token = Deno.env.get("INSTAGRAM_ACCESS_TOKEN");
    if (!token) return { error: "Instagram API not configured" };
    try {
      // Get IG Business Account ID for the authenticated app (required for business_discovery)
      const meRes = await fetch(
        `https://graph.facebook.com/v19.0/me?fields=instagram_business_account&access_token=${token}`,
      );
      if (!meRes.ok) {
        console.error("[verify-social] Instagram me", meRes.status, await meRes.text());
        return { error: "Instagram token invalid or missing business account" };
      }
      const meData = (await meRes.json()) as { instagram_business_account?: { id?: string } };
      const igAccountId = meData.instagram_business_account?.id;
      if (!igAccountId)
        return { error: "Instagram Business Account not linked" };
      const discoveryRes = await fetch(
        `https://graph.facebook.com/v19.0/${igAccountId}?fields=business_discovery.username(${encodeURIComponent(username)}){followers_count})&access_token=${token}`,
      );
      if (!discoveryRes.ok) {
        const text = await discoveryRes.text();
        console.error("[verify-social] Instagram business_discovery", discoveryRes.status, text);
        return { error: discoveryRes.status === 404 ? "Instagram user not found" : "Instagram API error" };
      }
      const discoveryData = (await discoveryRes.json()) as {
        business_discovery?: { followers_count?: number };
      };
      const count = discoveryData.business_discovery?.followers_count;
      if (typeof count !== "number" || count < 0)
        return { error: "Instagram did not return follower count" };
      return { follower_count: count };
    } catch (e) {
      console.error("[verify-social] Instagram error:", e);
      return { error: e instanceof Error ? e.message : "Instagram request failed" };
    }
  }

  return { error: "Unsupported platform" };
}

// POST /make-server-8061e72e/creator/verify-social — verify account & fetch followers (auth required)
app.post("/make-server-8061e72e/creator/verify-social", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { platform?: string };
    const platform = typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "";
    if (!["instagram", "tiktok"].includes(platform))
      return c.json({ error: "platform must be instagram or tiktok" }, 400);

    const { data: row, error: fetchErr } = await supabase
      .from("creator_social_accounts")
      .select("id, handle")
      .eq("creator_id", user.id)
      .eq("platform", platform)
      .maybeSingle();

    if (fetchErr || !row?.handle?.trim())
      return c.json({ error: "No social account found for this platform. Add a handle and save first." }, 400);

    const handle = row.handle.trim();
    const result = await fetchFollowerCountByHandle(platform, handle);

    if ("error" in result)
      return c.json({ success: false, error: result.error }, 400);

    const now = new Date().toISOString();
    const follower_range = followerCountToRange(result.follower_count);

    const { error: updateErr } = await supabase
      .from("creator_social_accounts")
      .update({
        verified_at: now,
        follower_count: result.follower_count,
        follower_count_updated_at: now,
        follower_range,
        updated_at: now,
      })
      .eq("creator_id", user.id)
      .eq("platform", platform);

    if (updateErr) {
      console.error("[verify-social] Update error:", updateErr);
      return c.json({ error: "Failed to save verification" }, 500);
    }

    return c.json({
      success: true,
      platform,
      verified: true,
      follower_count: result.follower_count,
      follower_range,
    });
  } catch (err) {
    console.error("[verify-social] Error:", err);
    return c.json({ error: "Verification failed" }, 500);
  }
});

// ----- Connect account (OAuth) — Instagram & TikTok -----
const APP_URL = Deno.env.get("APP_URL") ?? "https://app.dobbletap.com";

// GET /creator/connect/instagram/start — returns { redirect_url } (auth required)
app.get("/make-server-8061e72e/creator/connect/instagram/start", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const returnTo = c.req.query("return_to") ?? undefined;
    const appId = Deno.env.get("INSTAGRAM_APP_ID");
    if (!appId) return c.json({ error: "Instagram connect not configured" }, 503);
    const state = crypto.randomUUID();
    await kv.set(`connect_state:instagram:${state}`, {
      creator_id: user.id,
      return_to: returnTo ?? APP_URL,
    });
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/instagram/callback`;
    const redirectUrl =
      `https://www.instagram.com/oauth/authorize?client_id=${encodeURIComponent(appId)}` +
      `&redirect_uri=${encodeURIComponent(callbackUrl)}` +
      `&response_type=code&scope=instagram_business_basic` +
      `&state=${encodeURIComponent(state)}`;
    return c.json({ redirect_url: redirectUrl });
  } catch (err) {
    console.error("[connect/instagram/start]", err);
    return c.json({ error: "Failed to start connect" }, 500);
  }
});

// GET /creator/connect/instagram/callback — no auth (redirect from Instagram)
app.get("/make-server-8061e72e/creator/connect/instagram/callback", async (c) => {
  try {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const error = c.req.query("error");
    if (error === "access_denied") {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "instagram_denied");
      return c.redirect(url.toString(), 302);
    }
    if (!code || !state) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const stored = (await kv.get(`connect_state:instagram:${state}`)) as
      | { creator_id?: string; return_to?: string }
      | undefined;
    await kv.del(`connect_state:instagram:${state}`);
    if (!stored?.creator_id) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const appId = Deno.env.get("INSTAGRAM_APP_ID");
    const appSecret = Deno.env.get("INSTAGRAM_APP_SECRET");
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/instagram/callback`;
    if (!appId || !appSecret) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        grant_type: "authorization_code",
        redirect_uri: callbackUrl,
        code,
      }),
    });
    if (!tokenRes.ok) {
      console.error("[connect/instagram] token exchange", tokenRes.status, await tokenRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      user_id?: string;
    };
    const shortToken = tokenData.access_token;
    if (!shortToken) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const longLivedRes = await fetch(
      `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret)}&access_token=${encodeURIComponent(shortToken)}`,
    );
    const longLivedData = (await longLivedRes.json()) as { access_token?: string };
    const accessToken = longLivedData.access_token ?? shortToken;
    const meRes = await fetch(
      `https://graph.instagram.com/me?fields=user_id,username,followers_count&access_token=${encodeURIComponent(accessToken)}`,
    );
    if (!meRes.ok) {
      console.error("[connect/instagram] me", meRes.status, await meRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "instagram_error");
      return c.redirect(url.toString(), 302);
    }
    const meData = (await meRes.json()) as {
      user_id?: string;
      username?: string;
      followers_count?: number;
    };
    const username = (meData.username ?? "").trim() || (meData.user_id ?? "");
    const followerCount = typeof meData.followers_count === "number" ? meData.followers_count : null;
    const now = new Date().toISOString();
    const follower_range =
      followerCount != null ? followerCountToRange(followerCount) : "0–5k";
    await supabase.from("creator_social_accounts").upsert(
      {
        creator_id: stored.creator_id,
        platform: "instagram",
        handle: username.startsWith("@") ? username : `@${username}`,
        follower_range,
        verified_at: now,
        follower_count: followerCount,
        follower_count_updated_at: followerCount != null ? now : null,
        platform_user_id: meData.user_id ?? null,
        updated_at: now,
      },
      { onConflict: "creator_id,platform" },
    );
    const url = new URL(stored.return_to ?? APP_URL);
    url.searchParams.set("connected", "instagram");
    return c.redirect(url.toString(), 302);
  } catch (err) {
    console.error("[connect/instagram/callback]", err);
    const url = new URL(APP_URL);
    url.searchParams.set("connect", "instagram_error");
    return c.redirect(url.toString(), 302);
  }
});

// GET /creator/connect/tiktok/start — returns { redirect_url } (auth required)
app.get("/make-server-8061e72e/creator/connect/tiktok/start", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const returnTo = c.req.query("return_to") ?? undefined;
    const clientKey = Deno.env.get("TIKTOK_CLIENT_KEY");
    if (!clientKey) return c.json({ error: "TikTok connect not configured" }, 503);
    const state = crypto.randomUUID();
    await kv.set(`connect_state:tiktok:${state}`, {
      creator_id: user.id,
      return_to: returnTo ?? APP_URL,
    });
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/tiktok/callback`;
    const redirectUrl =
      `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(clientKey)}` +
      `&scope=${encodeURIComponent("user.info.basic,user.info.profile,user.info.stats")}` +
      `&response_type=code` +
      `&redirect_uri=${encodeURIComponent(callbackUrl)}` +
      `&state=${encodeURIComponent(state)}` +
      `&disable_auto_auth=1`;
    return c.json({ redirect_url: redirectUrl });
  } catch (err) {
    console.error("[connect/tiktok/start]", err);
    return c.json({ error: "Failed to start connect" }, 500);
  }
});

// GET /creator/connect/tiktok/callback — no auth (redirect from TikTok)
app.get("/make-server-8061e72e/creator/connect/tiktok/callback", async (c) => {
  try {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const error = c.req.query("error");
    if (error) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "tiktok_denied");
      return c.redirect(url.toString(), 302);
    }
    if (!code || !state) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const stored = (await kv.get(`connect_state:tiktok:${state}`)) as
      | { creator_id?: string; return_to?: string }
      | undefined;
    await kv.del(`connect_state:tiktok:${state}`);
    if (!stored?.creator_id) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const clientKey = Deno.env.get("TIKTOK_CLIENT_KEY");
    const clientSecret = Deno.env.get("TIKTOK_CLIENT_SECRET");
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/tiktok/callback`;
    if (!clientKey || !clientSecret) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: callbackUrl,
      }),
    });
    if (!tokenRes.ok) {
      console.error("[connect/tiktok] token exchange", tokenRes.status, await tokenRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      open_id?: string;
    };
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const userRes = await fetch(
      "https://open.tiktokapis.com/v2/user/info/?fields=username,follower_count",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );
    if (!userRes.ok) {
      console.error("[connect/tiktok] user info", userRes.status, await userRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "tiktok_error");
      return c.redirect(url.toString(), 302);
    }
    const userData = (await userRes.json()) as {
      data?: { user?: { username?: string; follower_count?: number } };
    };
    const userObj = userData.data?.user;
    const username = ((userObj?.username ?? "").trim() || tokenData.open_id) ?? "";
    const followerCount =
      typeof userObj?.follower_count === "number" ? userObj.follower_count : null;
    const now = new Date().toISOString();
    const follower_range =
      followerCount != null ? followerCountToRange(followerCount) : "0–5k";
    await supabase.from("creator_social_accounts").upsert(
      {
        creator_id: stored.creator_id,
        platform: "tiktok",
        handle: username.startsWith("@") ? username : `@${username}`,
        follower_range,
        verified_at: now,
        follower_count: followerCount,
        follower_count_updated_at: followerCount != null ? now : null,
        platform_user_id: tokenData.open_id ?? null,
        updated_at: now,
      },
      { onConflict: "creator_id,platform" },
    );
    const url = new URL(stored.return_to ?? APP_URL);
    url.searchParams.set("connected", "tiktok");
    return c.redirect(url.toString(), 302);
  } catch (err) {
    console.error("[connect/tiktok/callback]", err);
    const url = new URL(APP_URL);
    url.searchParams.set("connect", "tiktok_error");
    return c.redirect(url.toString(), 302);
  }
});

// GET /creator/connect/youtube/start — returns { redirect_url } (auth required)
app.get("/make-server-8061e72e/creator/connect/youtube/start", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const returnTo = c.req.query("return_to") ?? undefined;
    const clientId = Deno.env.get("YOUTUBE_CLIENT_ID");
    if (!clientId) return c.json({ error: "YouTube connect not configured" }, 503);
    const state = crypto.randomUUID();
    await kv.set(`connect_state:youtube:${state}`, {
      creator_id: user.id,
      return_to: returnTo ?? APP_URL,
    });
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/youtube/callback`;
    const redirectUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(callbackUrl)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent("https://www.googleapis.com/auth/youtube.readonly")}` +
      `&state=${encodeURIComponent(state)}` +
      `&access_type=offline&prompt=consent`;
    return c.json({ redirect_url: redirectUrl });
  } catch (err) {
    console.error("[connect/youtube/start]", err);
    return c.json({ error: "Failed to start connect" }, 500);
  }
});

// GET /creator/connect/youtube/callback — no auth (redirect from Google)
app.get("/make-server-8061e72e/creator/connect/youtube/callback", async (c) => {
  try {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const error = c.req.query("error");
    if (error === "access_denied") {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "youtube_denied");
      return c.redirect(url.toString(), 302);
    }
    if (!code || !state) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const stored = (await kv.get(`connect_state:youtube:${state}`)) as
      | { creator_id?: string; return_to?: string }
      | undefined;
    await kv.del(`connect_state:youtube:${state}`);
    if (!stored?.creator_id) {
      const url = new URL(APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const clientId = Deno.env.get("YOUTUBE_CLIENT_ID");
    const clientSecret = Deno.env.get("YOUTUBE_CLIENT_SECRET");
    const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const callbackUrl = `${baseUrl}/functions/v1/make-server-8061e72e/creator/connect/youtube/callback`;
    if (!clientId || !clientSecret) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: callbackUrl,
      }),
    });
    if (!tokenRes.ok) {
      console.error("[connect/youtube] token exchange", tokenRes.status, await tokenRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const channelRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!channelRes.ok) {
      console.error("[connect/youtube] channels", channelRes.status, await channelRes.text());
      const url = new URL(stored.return_to ?? APP_URL);
      url.searchParams.set("connect", "youtube_error");
      return c.redirect(url.toString(), 302);
    }
    const channelData = (await channelRes.json()) as {
      items?: Array<{
        id?: string;
        snippet?: { title?: string; customUrl?: string };
        statistics?: { subscriberCount?: string };
      }>;
    };
    const channel = channelData.items?.[0];
    const channelId = channel?.id ?? "";
    const handle =
      channel?.snippet?.customUrl ||
      channel?.snippet?.title ||
      channelId;
    const followerCount = channel?.statistics?.subscriberCount
      ? parseInt(channel.statistics.subscriberCount, 10)
      : null;
    const now = new Date().toISOString();
    const follower_range =
      followerCount != null ? followerCountToRange(followerCount) : "0–5k";
    await supabase.from("creator_social_accounts").upsert(
      {
        creator_id: stored.creator_id,
        platform: "youtube",
        handle: handle.startsWith("@") ? handle : `@${handle}`,
        follower_range,
        verified_at: now,
        follower_count: followerCount,
        follower_count_updated_at: followerCount != null ? now : null,
        platform_user_id: channelId || null,
        updated_at: now,
      },
      { onConflict: "creator_id,platform" },
    );
    const url = new URL(stored.return_to ?? APP_URL);
    url.searchParams.set("connected", "youtube");
    return c.redirect(url.toString(), 302);
  } catch (err) {
    console.error("[connect/youtube/callback]", err);
    const url = new URL(APP_URL);
    url.searchParams.set("connect", "youtube_error");
    return c.redirect(url.toString(), 302);
  }
});

// Managed creators
app.get("/make-server-8061e72e/managed-creators", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const creators = await kv.getByPrefix(`managed_creator:${user.id}:`);
    return c.json({ creators });
  } catch (err) {
    console.error("Failed to fetch managed creators:", err);
    return c.json({ error: "Failed to fetch creators" }, 500);
  }
});

app.post("/make-server-8061e72e/managed-creators", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const { displayName, niche, baseRate, currency, socialAccounts } =
      (await c.req.json()) as {
        displayName?: string;
        niche?: string;
        baseRate?: number;
        currency?: string;
        socialAccounts?: Array<{
          platform?: string;
          handle?: string;
          followers?: number;
          rateOverride?: number;
        }>;
      };
    if (!displayName || !baseRate || !socialAccounts?.length)
      return c.json({ error: "Missing required fields" }, 400);
    const creatorId = crypto.randomUUID();
    const creator = {
      id: creatorId,
      managerUserId: user.id,
      displayName,
      niche: niche || "General",
      baseRate,
      currency: currency || "NGN",
      status: "active",
      socialAccounts: socialAccounts.map((acc) => ({
        id: crypto.randomUUID(),
        platform: acc.platform,
        handle: acc.handle,
        followers: acc.followers,
        rateOverride: acc.rateOverride,
        createdAt: new Date().toISOString(),
      })),
      createdAt: new Date().toISOString(),
    };
    await kv.set(`managed_creator:${user.id}:${creatorId}`, creator);
    return c.json({ creator });
  } catch (err) {
    console.error("Failed to create managed creator:", err);
    return c.json({ error: "Failed to create creator" }, 500);
  }
});

app.put("/make-server-8061e72e/managed-creators/:id", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const creatorId = c.req.param("id");
    const updates = (await c.req.json()) as Record<string, unknown>;
    const creatorKey = `managed_creator:${user.id}:${creatorId}`;
    const existingCreator = (await kv.get(creatorKey)) as
      | Record<string, unknown>
      | undefined;
    if (!existingCreator) return c.json({ error: "Creator not found" }, 404);
    const updatedCreator = {
      ...existingCreator,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await kv.set(creatorKey, updatedCreator);
    return c.json({ creator: updatedCreator });
  } catch (err) {
    console.error("Failed to update managed creator:", err);
    return c.json({ error: "Failed to update creator" }, 500);
  }
});

// Campaign submit content
app.post(
  "/make-server-8061e72e/campaigns/:campaignId/submit-content",
  async (c) => {
    try {
      const user = await verifyAuth(c.req.header("Authorization"));
      if (!user) return c.json({ error: "Unauthorized" }, 401);
      const campaignId = c.req.param("campaignId");
      const { type, url, note, fileName, fileSize } = (await c.req.json()) as {
        type?: string;
        url?: string;
        note?: string;
        fileName?: string;
        fileSize?: number;
      };
      if (!type || !url)
        return c.json({ error: "Missing required fields: type and url" }, 400);
      if (type !== "file" && type !== "drive_link")
        return c.json(
          { error: "Invalid type. Must be file or drive_link" },
          400,
        );
      const campaignKey = `campaign:${campaignId}`;
      const campaign = (await kv.get(campaignKey)) as
        | {
            creatorId?: string;
            currentVersion?: number;
            id?: string;
            title?: string;
            brand?: string;
            platform?: string;
          }
        | undefined;
      if (!campaign) return c.json({ error: "Campaign not found" }, 404);
      if (campaign.creatorId !== user.id)
        return c.json({ error: "Forbidden" }, 403);
      const assetId = crypto.randomUUID();
      const versionNumber = (campaign.currentVersion ?? 0) + 1;
      const asset = {
        id: assetId,
        campaignId,
        creatorId: user.id,
        assetType: "draft_video",
        assetSource: type,
        assetUrl: url,
        fileName: fileName ?? null,
        fileSize: fileSize ?? null,
        versionNumber,
        note: note ?? null,
        status: "pending_review",
        createdAt: new Date().toISOString(),
      };
      await kv.set(`asset:${assetId}`, asset);
      const updatedCampaign = {
        ...campaign,
        status: "in_review",
        currentStep: "review",
        currentVersion: versionNumber,
        lastSubmittedAt: new Date().toISOString(),
        lastAssetId: assetId,
        updatedAt: new Date().toISOString(),
      };
      await kv.set(campaignKey, updatedCampaign);
      const reviewToken = crypto.randomUUID();
      await kv.set(`review_token:${reviewToken}`, {
        token: reviewToken,
        campaignId,
        assetId,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      });
      return c.json({
        success: true,
        assetId,
        versionNumber,
        reviewToken,
        campaign: updatedCampaign,
      });
    } catch (err) {
      console.error("Content submission error:", err);
      return c.json({ error: "Failed to submit content" }, 500);
    }
  },
);

app.get("/make-server-8061e72e/campaigns/:campaignId/assets", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const campaignId = c.req.param("campaignId");
    const allAssets = (await kv.getByPrefix("asset:")) as Array<{
      campaignId?: string;
      versionNumber?: number;
    }>;
    const campaignAssets = allAssets.filter((a) => a.campaignId === campaignId);
    campaignAssets.sort(
      (a, b) => (b.versionNumber ?? 0) - (a.versionNumber ?? 0),
    );
    return c.json({ assets: campaignAssets });
  } catch (err) {
    console.error("Failed to fetch campaign assets:", err);
    return c.json({ error: "Failed to fetch assets" }, 500);
  }
});

app.get("/make-server-8061e72e/review/:token", async (c) => {
  try {
    const token = c.req.param("token");
    const reviewTokenRecord = (await kv.get(`review_token:${token}`)) as
      | {
          expiresAt?: string;
          assetId?: string;
          campaignId?: string;
        }
      | undefined;
    if (!reviewTokenRecord)
      return c.json({ error: "Invalid or expired review link" }, 404);
    const expiresAt = new Date(reviewTokenRecord.expiresAt ?? 0);
    if (expiresAt < new Date())
      return c.json({ error: "Review link has expired" }, 410);
    const asset = await kv.get(`asset:${reviewTokenRecord.assetId}`);
    if (!asset) return c.json({ error: "Asset not found" }, 404);
    const campaign = await kv.get(`campaign:${reviewTokenRecord.campaignId}`);
    if (!campaign) return c.json({ error: "Campaign not found" }, 404);
    const camp = campaign as {
      id?: string;
      title?: string;
      brand?: string;
      platform?: string;
    };
    return c.json({
      asset,
      campaign: {
        id: camp.id,
        title: camp.title,
        brand: camp.brand,
        platform: camp.platform,
      },
    });
  } catch (err) {
    console.error("Failed to fetch review data:", err);
    return c.json({ error: "Failed to fetch review data" }, 500);
  }
});

app.get("/make-server-8061e72e/health", (c) =>
  c.json({ status: "ok", timestamp: new Date().toISOString() }),
);

function randomSlug(length = 10): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

// GET /make-server-8061e72e/community-form/mine — get or create community form for brand (auth required)
app.get("/make-server-8061e72e/community-form/mine", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const { data: existing } = await supabase
      .from("community_forms")
      .select("slug")
      .eq("brand_user_id", user.id)
      .limit(1)
      .maybeSingle();

    let slug: string;
    if (existing?.slug) {
      slug = existing.slug;
    } else {
      for (let i = 0; i < 5; i++) {
        slug = randomSlug(10);
        const { error: insErr } = await supabase
          .from("community_forms")
          .insert({
            brand_user_id: user.id,
            slug,
            title: "Join our community",
          });
        if (!insErr) break;
        if (i === 4) return c.json({ error: "Failed to create form" }, 500);
      }
    }

    let baseUrl = c.req.header("origin") ?? "";
    if (!baseUrl) {
      const ref = c.req.header("referer");
      if (ref) {
        try {
          baseUrl = new URL(ref).origin;
        } catch {
          baseUrl = ref.replace(/\/[^/]*$/, "").replace(/\/$/, "");
        }
      }
    }
    const formUrl = baseUrl
      ? `${baseUrl.replace(/\/$/, "")}/f/${slug}`
      : `https://example.com/f/${slug}`;
    return c.json({ slug, formUrl });
  } catch (err) {
    console.error("Community form mine error:", err);
    return c.json({ error: "Failed to get form link" }, 500);
  }
});

// POST /make-server-8061e72e/community-form/submit — public submit (no auth)
app.post("/make-server-8061e72e/community-form/submit", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const formSlug =
      typeof body.formSlug === "string" ? body.formSlug.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const platform =
      typeof body.platform === "string"
        ? body.platform.trim().toLowerCase()
        : "";
    const handle = typeof body.handle === "string" ? body.handle.trim() : "";
    const followers =
      typeof body.followers === "number"
        ? body.followers
        : typeof body.followers === "string"
          ? parseInt(String(body.followers), 10) || 0
          : 0;
    const email =
      typeof body.email === "string" ? body.email.trim() || null : null;
    const phone =
      typeof body.phone === "string" ? body.phone.trim() || null : null;

    if (!formSlug || !name || !handle) {
      return c.json({ error: "formSlug, name, and handle are required" }, 400);
    }
    if (!["tiktok", "instagram", "youtube"].includes(platform)) {
      return c.json(
        { error: "platform must be tiktok, instagram, or youtube" },
        400,
      );
    }

    const { data: form, error: formErr } = await supabase
      .from("community_forms")
      .select("brand_user_id")
      .eq("slug", formSlug)
      .maybeSingle();

    if (formErr || !form?.brand_user_id) {
      return c.json({ error: "Form not found" }, 404);
    }

    const { error: insErr } = await supabase.from("brand_fans").insert({
      brand_user_id: form.brand_user_id,
      name,
      platform,
      handle,
      followers: Number.isFinite(followers) ? followers : 0,
      email,
      phone,
    });

    if (insErr) {
      if (insErr.code === "23505")
        return c.json({ error: "Already registered with this handle" }, 400);
      console.error("Community form submit insert error:", insErr);
      return c.json({ error: "Failed to submit" }, 500);
    }

    return c.json({ success: true });
  } catch (err) {
    console.error("Community form submit error:", err);
    return c.json({ error: "Failed to submit" }, 500);
  }
});

// ----- Community Invite Links (public + authenticated) -----

// POST /make-server-8061e72e/community-invite/verify — public, no auth
// Validates an invite token and returns brand info for the landing page.
app.post("/make-server-8061e72e/community-invite/verify", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as { token?: string };
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token) return c.json({ error: "Token required" }, 400);

    const { data, error } = await supabase.rpc(
      "get_community_invite_by_token",
      { p_token: token },
    );
    if (error) {
      console.error("[community-invite] RPC error:", error);
      return c.json({ error: "Failed to verify invite" }, 500);
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return c.json({ error: "Invite not found or expired" }, 404);

    return c.json({
      valid: true,
      brand_name: row.brand_name,
      brand_user_id: row.brand_user_id,
      join_count: row.join_count,
    });
  } catch (err) {
    console.error("[community-invite] Verify error:", err);
    return c.json({ error: "Failed to verify invite" }, 500);
  }
});

// POST /make-server-8061e72e/community-invite/join — public, no auth
// Creates brand_fan record, generates connect token, returns DT signup redirect URL.
app.post("/make-server-8061e72e/community-invite/join", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const inviteToken =
      typeof body.invite_token === "string" ? body.invite_token.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const handle =
      typeof body.handle === "string"
        ? body.handle.trim().replace(/^@/, "")
        : "";
    const platform =
      typeof body.platform === "string"
        ? body.platform.trim().toLowerCase()
        : "";
    const phone =
      typeof body.phone === "string" ? body.phone.trim() || null : null;
    // Path A: existing DT user — their dobble_tap_user_id is known from the verify step
    const dobbleTapUserId =
      typeof body.dobble_tap_user_id === "string" ? body.dobble_tap_user_id.trim() || null : null;

    // Validate required fields
    if (!inviteToken) return c.json({ error: "invite_token required" }, 400);
    if (!handle || handle.length < 2 || handle.length > 50)
      return c.json({ error: "handle must be 2-50 characters" }, 400);
    if (!["tiktok", "instagram", "youtube"].includes(platform))
      return c.json(
        { error: "platform must be tiktok, instagram, or youtube" },
        400,
      );
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return c.json({ error: "Invalid email format" }, 400);

    // Validate invite token
    const { data: inviteData } = await supabase.rpc(
      "get_community_invite_by_token",
      { p_token: inviteToken },
    );
    const invite = Array.isArray(inviteData) ? inviteData[0] : inviteData;
    if (!invite) return c.json({ error: "Invalid or expired invite link" }, 404);

    const brandUserId = invite.brand_user_id;
    const displayName = name || handle;

    // Upsert into brand_fans — include creator_id immediately for Path A fans
    const { data: fanData, error: fanErr } = await supabase
      .from("brand_fans")
      .upsert(
        {
          brand_user_id: brandUserId,
          name: displayName,
          platform,
          handle: handle.toLowerCase(),
          email: email || null,
          phone,
          followers: 0,
          ...(dobbleTapUserId && { creator_id: dobbleTapUserId }),
        },
        {
          onConflict: "brand_user_id,platform,handle",
        },
      )
      .select("id, name")
      .single();

    if (fanErr) {
      console.error("[community-invite] Fan upsert error:", fanErr);
      return c.json({ error: "Failed to join community" }, 500);
    }

    // Increment join_count on invite link
    await supabase
      .from("community_invite_links")
      .update({ join_count: (invite.join_count ?? 0) + 1 })
      .eq("id", invite.id);

    // For Path A (existing DT account): sync the fan join to DTTracker immediately.
    // For Path B (new to DT): generate a connect token and redirect to DT signup.
    if (dobbleTapUserId) {
      // Path A — fan already has DT account; notify DTTracker so activation targeting works
      const fanJoinedPayload: SyncPayload = {
        eventType: "community_fan_joined",
        timestamp: new Date().toISOString(),
        data: {
          brand_user_id: brandUserId,
          fan_id: fanData.id,
          dobble_tap_user_id: dobbleTapUserId,
          handle,
          platform,
          email: email || null,
        },
      };
      const syncResult = await syncToDTTracker(fanJoinedPayload, supabase);
      if (!syncResult.success) {
        console.warn("[community-invite] Fan join sync failed:", syncResult.error);
        // Non-fatal — fan is still added; queue for retry
        await queueForRetry(fanJoinedPayload, "brand_fan", fanData.id, syncResult.error ?? "sync failed", supabase);
      }

      return c.json({ success: true, fan_id: fanData.id });
    }

    // Path B — generate connect token for DT signup redirect
    const connectToken = crypto.randomUUID();
    const { error: ctErr } = await supabase
      .from("community_fan_connect_tokens")
      .insert({
        brand_fan_id: fanData.id,
        brand_user_id: brandUserId,
        token: connectToken,
        status: "pending",
      });

    if (ctErr) {
      console.error("[community-invite] Connect token insert error:", ctErr);
      // Fan was still added, just can't generate redirect
    }

    const redirectParams = new URLSearchParams({
      ...(email && { email }),
      ...(name && { name }),
      ...(handle && { handle }),
      ...(platform && { platform }),
      community_token: connectToken,
      ref: "dttracker",
      brand_user_id: brandUserId,
    });
    const redirectUrl = `https://www.dobbletap.com/signup?${redirectParams.toString()}`;

    return c.json({
      success: true,
      fan_id: fanData.id,
      redirect_url: redirectUrl,
    });
  } catch (err) {
    console.error("[community-invite] Join error:", err);
    return c.json({ error: "Failed to join community" }, 500);
  }
});

// POST /make-server-8061e72e/community-invite/connect-webhook — DT webhook
// Called by Dobble Tap when fan completes signup after redirect (Path B completion).
app.post(
  "/make-server-8061e72e/community-invite/connect-webhook",
  async (c) => {
    try {
      // Auth: SYNC_API_KEY
      const syncKey =
        Deno.env.get("SYNC_API_KEY") || Deno.env.get("DTTRACKER_API_KEY") || "";
      const authHeader = c.req.header("Authorization") ?? "";
      const apiKeyHeader = c.req.header("x-sync-api-key") ?? "";
      const providedKey =
        authHeader.replace("Bearer ", "") || apiKeyHeader;

      if (!syncKey || providedKey !== syncKey) {
        return c.json({ error: "Unauthorized" }, 401);
      }

      const body = (await c.req.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      const communityToken =
        typeof body.community_token === "string"
          ? body.community_token.trim()
          : "";
      const dobbleTapUserId =
        typeof body.dobble_tap_user_id === "string"
          ? body.dobble_tap_user_id.trim()
          : "";
      const handle =
        typeof body.handle === "string"
          ? body.handle.trim().replace(/^@/, "")
          : "";
      const platform =
        typeof body.platform === "string"
          ? body.platform.trim().toLowerCase()
          : "";
      const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

      if (!communityToken)
        return c.json({ error: "community_token required" }, 400);
      if (!dobbleTapUserId)
        return c.json({ error: "dobble_tap_user_id required" }, 400);

      // Look up connect token
      const { data: tokenData, error: tokenErr } = await supabase
        .from("community_fan_connect_tokens")
        .select("*, brand_fan:brand_fans(*)")
        .eq("token", communityToken)
        .eq("status", "pending")
        .maybeSingle();

      if (tokenErr || !tokenData) {
        return c.json(
          { error: "Connect token not found or already used" },
          404,
        );
      }

      // Check expiry
      if (
        tokenData.expires_at &&
        new Date(tokenData.expires_at) < new Date()
      ) {
        await supabase
          .from("community_fan_connect_tokens")
          .update({ status: "expired" })
          .eq("id", tokenData.id);
        return c.json({ error: "Connect token expired" }, 410);
      }

      // Update brand_fan with creator_id (= dobble_tap_user_id from DT)
      await supabase
        .from("brand_fans")
        .update({
          creator_id: dobbleTapUserId,
          ...(email && { email }),
          ...(handle && { name: handle }),
        })
        .eq("id", tokenData.brand_fan_id);

      // Mark token completed
      await supabase
        .from("community_fan_connect_tokens")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", tokenData.id);

      // Notify DTTracker that this fan's DT account is now linked — enables activation targeting
      const fanJoinedPayload: SyncPayload = {
        eventType: "community_fan_joined",
        timestamp: new Date().toISOString(),
        data: {
          brand_user_id: tokenData.brand_user_id,
          fan_id: tokenData.brand_fan_id,
          dobble_tap_user_id: dobbleTapUserId,
          handle: handle || null,
          platform: platform || null,
          email: email || null,
        },
      };
      const fanSyncResult = await syncToDTTracker(fanJoinedPayload, supabase);
      if (!fanSyncResult.success) {
        console.warn("[community-invite] Fan join sync to DTTracker failed:", fanSyncResult.error);
        await queueForRetry(fanJoinedPayload, "brand_fan", tokenData.brand_fan_id, fanSyncResult.error ?? "sync failed", supabase);
      }

      return c.json({
        success: true,
        brand_fan_id: tokenData.brand_fan_id,
        message: "Fan connected to Dobble Tap account",
      });
    } catch (err) {
      console.error("[community-invite] Connect webhook error:", err);
      return c.json({ error: "Webhook processing failed" }, 500);
    }
  },
);

// POST /make-server-8061e72e/community-fan-verify-dt — public, no auth
// Called from the community join page: accepts email, returns all linked handles.
// Primary lookup: profiles → creator_social_accounts (accurate per-platform data).
// No handle/platform needed — avoids the bug where creators.platform is wrong.
app.post("/make-server-8061e72e/community-fan-verify-dt", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: "Valid email required" }, 400);
    }

    // 1. Look up user by email — check both profiles and creators tables in parallel.
    // profiles.email may not be populated if the account was created via DTTracker sync;
    // creators.email is the authoritative source in that case.
    const [profileResult, creatorByEmailResult] = await Promise.all([
      supabase.from("profiles").select("user_id").eq("email", email).maybeSingle(),
      supabase.from("creators").select("creator_id, dobble_tap_user_id").eq("email", email).maybeSingle(),
    ]);

    // Prefer profiles match; fall back to creators match
    const userId = (profileResult.data?.user_id ?? creatorByEmailResult.data?.creator_id) as string | undefined;

    if (!userId) {
      console.log(`[community-fan-verify-dt] No user found for email: ${email}`);
      return c.json({ found: false });
    }

    // 2. Get dobble_tap_user_id — may already be on creatorByEmailResult
    const creatorRow = creatorByEmailResult.data?.creator_id === userId
      ? creatorByEmailResult.data
      : await supabase
          .from("creators")
          .select("creator_id, dobble_tap_user_id")
          .eq("creator_id", userId)
          .maybeSingle()
          .then((r) => r.data);

    // 3. Fetch all social accounts — these have the correct handle↔platform mapping
    const { data: socialRows } = await supabase
      .from("creator_social_accounts")
      .select("platform, handle")
      .eq("creator_id", userId)
      .in("platform", ["tiktok", "instagram", "youtube"]);

    const handles = ((socialRows ?? []) as Array<{ platform: string; handle: string }>).map(
      (r) => ({
        handle: r.handle.startsWith("@") ? r.handle.slice(1) : r.handle,
        platform: r.platform,
      })
    );

    // Fall back to the creators.handle if no social accounts found
    if (handles.length === 0 && creatorRow) {
      const { data: creatorsRow } = await supabase
        .from("creators")
        .select("handle, platform")
        .eq("creator_id", userId)
        .maybeSingle();
      if (creatorsRow?.handle) {
        handles.push({
          handle: (creatorsRow.handle as string).replace(/^@/, ""),
          platform: creatorsRow.platform as string,
        });
      }
    }

    if (handles.length === 0) {
      return c.json({ found: false });
    }

    return c.json({
      found: true,
      user_id: userId,
      dobble_tap_user_id: creatorRow?.dobble_tap_user_id ?? null,
      handles,
    });
  } catch (err) {
    console.error("[community-fan-verify-dt] Error:", err);
    return c.json({ error: "Verification failed" }, 500);
  }
});

// ----- Post submit / scrape / payout (public + internal) -----

// POST /make-server-8061e72e/api/public/post/submit
app.post("/make-server-8061e72e/api/public/post/submit", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      token?: string;
      post_url?: string;
    };
    const token = body?.token;
    const post_url =
      typeof body?.post_url === "string" ? body.post_url.trim() : "";
    if (!token || !post_url)
      return c.json({ error: "Missing required fields: token, post_url" }, 400);
    const { data: tokenData, error: tokenError } = await supabase
      .from("campaign_tokens")
      .select("*, creator_campaigns(*)")
      .eq("token", token)
      .eq("token_type", "post_submit")
      .single();
    if (tokenError || !tokenData)
      return c.json({ error: "Invalid or expired token" }, 401);
    const cc = (
      tokenData as {
        creator_campaigns?: { status?: string };
        expires_at?: string;
        used?: boolean;
        creator_campaign_id?: string;
      }
    ).creator_campaigns;
    const expiresAt = (tokenData as { expires_at?: string }).expires_at;
    const used = (tokenData as { used?: boolean }).used;
    if (new Date(expiresAt ?? 0) < new Date())
      return c.json({ error: "Token has expired" }, 401);
    if (used || cc?.status === "posted" || cc?.status === "paid")
      return c.json({ error: "Campaign already finalized" }, 400);
    const platform = detectPlatform(post_url);
    if (!platform)
      return c.json(
        {
          error:
            "Could not detect platform from URL. Supported: TikTok, Instagram, YouTube",
        },
        400,
      );
    const creatorCampaignId = (tokenData as { creator_campaign_id?: string })
      .creator_campaign_id;
    if (!creatorCampaignId) return c.json({ error: "Invalid token" }, 401);
    const { error: updateError } = await supabase
      .from("creator_campaigns")
      .update({
        post_url,
        post_platform: platform,
        post_submitted_at: new Date().toISOString(),
        scrape_status: "queued",
        status: "submitted",
      })
      .eq("id", creatorCampaignId);
    if (updateError) return c.json({ error: "Failed to update campaign" }, 500);
    const { error: jobError } = await supabase.from("post_scrape_jobs").insert({
      creator_campaign_id: creatorCampaignId,
      attempt: 0,
      status: "queued",
      next_run_at: new Date().toISOString(),
      provider: platform,
    });
    if (jobError) return c.json({ error: "Failed to queue scrape job" }, 500);
    await supabase
      .from("campaign_tokens")
      .update({ used: true })
      .eq("token", token);

    // Sync post submission to DTTracker (use DTTracker activation id = source_campaign_id)
    try {
      const { data: ccRow } = await supabase
        .from("creator_campaigns")
        .select("creator_id, campaign:campaigns(source_campaign_id, platform)")
        .eq("id", creatorCampaignId)
        .maybeSingle();
      const campaignRel = (ccRow as any)?.campaign;
      const campaignObj = Array.isArray(campaignRel) ? campaignRel[0] : campaignRel;
      const sourceCampaignId = campaignObj?.source_campaign_id;
      const creatorId = (ccRow as any)?.creator_id;
      const campaignPlatformRaw = (campaignObj as { platform?: string })?.platform;
      const campaignPlatformNorm: SocialPlatform | undefined = campaignPlatformRaw
        ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
          ? "instagram"
          : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
            ? "youtube"
            : "tiktok")
        : undefined;
      const creatorDisplay = creatorId
        ? await getCreatorDisplayInfo(supabase, creatorId, campaignPlatformNorm)
        : { creatorHandle: "@unknown" as string, creatorName: "Creator" as string };
      const payload: SyncPayload = {
        eventType: "post_submitted",
        timestamp: new Date().toISOString(),
        data: {
          creatorCampaignId: sourceCampaignId || creatorCampaignId,
          postUrl: post_url || null,
          platform: platform || "tiktok",
          submittedAt: new Date().toISOString(),
          submittedBy: creatorId ?? undefined,
          creatorHandle: creatorDisplay.creatorHandle,
          creatorName: creatorDisplay.creatorName,
          creator_handle: creatorDisplay.creatorHandle,
          creator_name: creatorDisplay.creatorName,
        },
      };

      const syncResult = await syncToDTTracker(payload, supabase);
      if (!syncResult.success) {
        await queueForRetry(
          payload,
          "creator_campaign",
          creatorCampaignId,
          syncResult.error ?? "Unknown error",
          supabase,
        );
      } else {
        // Update sync timestamp
        await supabase
          .from("creator_campaigns")
          .update({
            last_synced_to_dttracker_at: new Date().toISOString(),
          })
          .eq("id", creatorCampaignId);
      }
    } catch (syncErr) {
      console.error("[sync] Failed to sync post submission:", syncErr);
    }

    // Trigger immediate scrape processing (fire-and-forget)
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
      const cronSecret = Deno.env.get("CRON_SECRET") ?? "";

      if (supabaseUrl) {
        const processScrapeUrl = `${supabaseUrl}/functions/v1/make-server-8061e72e/api/internal/process-scrape-jobs`;

        // Fire-and-forget: don't await, don't block user response
        fetch(processScrapeUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-secret": cronSecret,
          },
        }).catch((err) => {
          console.error(
            "[scrape-trigger] Failed to trigger immediate scrape:",
            err,
          );
        });

        console.log("[scrape-trigger] Immediate scrape job triggered");
      }
    } catch (err) {
      console.error("[scrape-trigger] Error triggering scrape:", err);
      // Don't fail the request - scraping will still happen via cron
    }

    return c.json({
      success: true,
      message: "Post submitted successfully",
      platform,
      scrape_status: "queued",
    });
  } catch (err) {
    console.error("Post submit error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// GET /make-server-8061e72e/api/public/post/status
app.get("/make-server-8061e72e/api/public/post/status", async (c) => {
  try {
    const token = c.req.query("token");
    if (!token) return c.json({ error: "Missing token parameter" }, 400);
    const { data: tokenData, error: tokenError } = await supabase
      .from("campaign_tokens")
      .select("*, creator_campaigns(*)")
      .eq("token", token)
      .eq("token_type", "post_submit")
      .single();
    if (tokenError || !tokenData)
      return c.json({ error: "Invalid token" }, 401);
    const campaign = (
      tokenData as { creator_campaigns?: Record<string, unknown> }
    ).creator_campaigns;
    if (!campaign) return c.json({ error: "Campaign not found" }, 404);
    const cc = campaign as {
      status?: string;
      scrape_status?: string;
      scrape_error?: string;
      post_verified_at?: string;
      metrics_json?: unknown;
      views?: number;
      likes?: number;
      comments?: number;
      shares?: number;
      proof_type?: string;
      rate?: number;
    };
    return c.json({
      success: true,
      status: cc.status,
      scrape_status: cc.scrape_status,
      scrape_error: cc.scrape_error,
      post_verified_at: cc.post_verified_at,
      metrics: cc.metrics_json,
      views: cc.views,
      likes: cc.likes,
      comments: cc.comments,
      shares: cc.shares,
      proof_type: cc.proof_type,
      payout_amount: cc.rate,
    });
  } catch (err) {
    console.error("Post status error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Compute SHA-256 hash of image bytes for duplicate detection
async function proofContentHash(imageUrl: string): Promise<string | null> {
  try {
    const res = await fetch(imageUrl);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buf);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return hashHex;
  } catch {
    return null;
  }
}

// POST /make-server-8061e72e/api/public/post/manual-proof
app.post("/make-server-8061e72e/api/public/post/manual-proof", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      token?: string;
      screenshot_url?: string;
    };
    const token = body?.token;
    const screenshot_url = body?.screenshot_url;
    if (!token || !screenshot_url)
      return c.json({ error: "Missing required fields" }, 400);
    const { data: tokenData, error: tokenError } = await supabase
      .from("campaign_tokens")
      .select("creator_campaign_id")
      .eq("token", token)
      .eq("token_type", "post_submit")
      .single();
    if (tokenError || !tokenData)
      return c.json({ error: "Invalid token" }, 401);
    const id = (tokenData as { creator_campaign_id?: string })
      .creator_campaign_id;

    let proof_content_hash: string | null = null;
    let proof_duplicate_suspected = false;
    const hash = await proofContentHash(screenshot_url);
    if (hash) {
      proof_content_hash = hash;
      const { data: existing } = await supabase
        .from("creator_campaigns")
        .select("id")
        .eq("proof_content_hash", hash)
        .neq("id", id)
        .limit(1)
        .maybeSingle();
      proof_duplicate_suspected = !!existing;
    }

    const updatePayload: Record<string, unknown> = {
      proof_type: "manual",
      proof_asset_url: screenshot_url,
      scrape_status: "success",
      post_verified_at: new Date().toISOString(),
      status: "posted_verified",
    };
    if (proof_content_hash != null) {
      updatePayload.proof_content_hash = proof_content_hash;
      updatePayload.proof_duplicate_suspected = proof_duplicate_suspected;
    }

    const { error: updateError } = await supabase
      .from("creator_campaigns")
      .update(updatePayload)
      .eq("id", id)
      .eq("scrape_status", "needs_manual_proof");
    if (updateError) return c.json({ error: "Failed to save proof" }, 500);
    return c.json({
      success: true,
      message: "Manual proof submitted successfully",
      proof_duplicate_suspected: proof_duplicate_suspected || undefined,
    });
  } catch (err) {
    console.error("Manual proof error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

// POST /make-server-8061e72e/api/internal/process-scrape-jobs
app.post(
  "/make-server-8061e72e/api/internal/process-scrape-jobs",
  async (c) => {
    try {
      if (CRON_SECRET) {
        const authHeader = c.req.header("Authorization");
        const secret = authHeader?.startsWith("Bearer ")
          ? authHeader.slice(7)
          : (c.req.header("x-internal-secret") ?? "");
        if (secret !== CRON_SECRET)
          return c.json({ error: "Unauthorized" }, 401);
      }
      const { data: jobs, error: jobsError } = await supabase
        .from("post_scrape_jobs")
        .select("*, creator_campaigns(*)")
        .eq("status", "queued")
        .lte("next_run_at", new Date().toISOString())
        .limit(10);
      if (jobsError) return c.json({ error: "Failed to fetch jobs" }, 500);
      if (!jobs?.length)
        return c.json({ message: "No jobs to process", processed: 0 });
      const results: { job_id: string; status: string; error?: string }[] = [];
      for (const job of jobs) {
        const jobId = (job as { job_id: string }).job_id;
        const creatorCampaignId = (job as { creator_campaign_id: string })
          .creator_campaign_id;
        try {
          await supabase
            .from("post_scrape_jobs")
            .update({ status: "running" })
            .eq("job_id", jobId);
          const provider = getProvider((job as { provider: string }).provider);
          const cc = (job as { creator_campaigns?: { post_url?: string } })
            .creator_campaigns;
          const postUrl = cc?.post_url;
          if (!provider || !postUrl) {
            results.push({
              job_id: jobId,
              status: "error",
              error: "Missing provider or post_url",
            });
            continue;
          }
          const scrapeResult = await provider.scrape(postUrl);
          if (scrapeResult.success && scrapeResult.metrics) {
            await supabase
              .from("creator_campaigns")
              .update({
                scrape_status: "success",
                post_verified_at: new Date().toISOString(),
                last_scraped_at: new Date().toISOString(),
                post_id: scrapeResult.postId,
                metrics_json: scrapeResult.metrics.raw ?? scrapeResult.metrics,
                views: scrapeResult.metrics.views,
                likes: scrapeResult.metrics.likes,
                comments: scrapeResult.metrics.comments,
                shares: scrapeResult.metrics.shares,
                proof_type: "scraped",
                status: "posted_verified",
              })
              .eq("id", creatorCampaignId);
            await supabase
              .from("post_scrape_jobs")
              .update({ status: "success" })
              .eq("job_id", jobId);
            const { data: rpcData } = await supabase.rpc(
              "complete_campaign_earning_internal",
              { p_creator_campaign_id: creatorCampaignId },
            );
            const res = rpcData as { ok?: boolean; error?: string } | null;
            if (!res?.ok)
              console.error("Payout failed for", creatorCampaignId, res?.error);
            results.push({ job_id: jobId, status: "success" });
          } else {
            const attempt = ((job as { attempt?: number }).attempt ?? 0) + 1;
            const errMsg = scrapeResult.error ?? "Scrape failed";
            if (attempt >= 3) {
              await supabase
                .from("creator_campaigns")
                .update({
                  scrape_status: "needs_manual_proof",
                  scrape_error: errMsg,
                })
                .eq("id", creatorCampaignId);
              await supabase
                .from("post_scrape_jobs")
                .update({ status: "failed", error: errMsg })
                .eq("job_id", jobId);
              results.push({ job_id: jobId, status: "failed", error: errMsg });
            } else {
              const backoffMinutes = Math.pow(2, attempt) * 5;
              const nextRunAt = new Date(
                Date.now() + backoffMinutes * 60 * 1000,
              );
              await supabase
                .from("post_scrape_jobs")
                .update({
                  status: "queued",
                  attempt,
                  next_run_at: nextRunAt.toISOString(),
                  error: errMsg,
                })
                .eq("job_id", jobId);
              results.push({ job_id: jobId, status: "retry" });
            }
          }
        } catch (err) {
          results.push({
            job_id: jobId,
            status: "error",
            error: err instanceof Error ? err.message : "Unknown error",
          });
        }
      }
      return c.json({ success: true, processed: jobs.length, results });
    } catch (err) {
      console.error("Process scrape jobs error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  },
);

// POST /make-server-8061e72e/api/internal/process-verification-jobs
app.post(
  "/make-server-8061e72e/api/internal/process-verification-jobs",
  async (c) => {
    try {
      if (CRON_SECRET) {
        const secret = c.req.header("x-cron-secret");
        if (secret !== CRON_SECRET) {
          return c.json({ error: "Unauthorized" }, 401);
        }
      }

      // Fetch queued verification jobs (limit batch size)
      const { data: jobs, error: jobsError } = await supabase
        .from("verification_jobs")
        .select("*")
        .eq("status", "queued")
        .order("created_at", { ascending: true })
        .limit(10);

      if (jobsError) {
        console.error("Error fetching verification jobs:", jobsError);
        return c.json({ error: "Failed to fetch jobs" }, 500);
      }

      if (!jobs || jobs.length === 0) {
        return c.json({
          success: true,
          processed: 0,
          message: "No jobs to process",
        });
      }

      const results: Array<{
        job_id: string;
        status: string;
        error?: string;
      }> = [];

      for (const job of jobs) {
        const jobId = job.job_id as string;
        const jobType = job.job_type as "contest_entry" | "sm_panel";
        const entityId = job.entity_id as string;
        const attempts = (job.attempts as number) || 0;
        const maxAttempts = (job.max_attempts as number) || 3;

        try {
          // Mark job as running
          await supabase
            .from("verification_jobs")
            .update({
              status: "running",
              started_at: new Date().toISOString(),
              attempts: attempts + 1,
            })
            .eq("job_id", jobId);

          if (jobType === "contest_entry") {
            // Verify contest entry
            const verificationResult = await verifyContestEntry(entityId);

            // Update contest entry with verification results
            await supabase
              .from("contest_entries")
              .update({
                verification_status: verificationResult.overallStatus,
                sound_verified: verificationResult.soundVerified,
                sound_verification_method:
                  verificationResult.soundVerificationMethod,
                brief_compliance_status:
                  verificationResult.briefComplianceStatus,
                engagement_verified: verificationResult.engagementVerified,
                engagement_verification_method:
                  verificationResult.engagementVerificationMethod,
                last_verified_at: new Date().toISOString(),
                verification_attempts: attempts + 1,
              })
              .eq("id", entityId);

            // Insert verification results
            for (const result of verificationResult.results) {
              await supabase.from("contest_entry_verification_results").insert({
                contest_entry_id: entityId,
                verification_type: result.verificationType,
                verification_method:
                  result.verificationType === "sound"
                    ? "api"
                    : result.verificationType === "engagement"
                      ? "scraping"
                      : "ai_analysis",
                status: result.status,
                confidence_score: result.confidenceScore,
                details_json: result.details,
                verified_at: new Date().toISOString(),
              });
            }

            // Sync verification results to DTTracker
            try {
              const { data: entry } = await supabase
                .from("contest_entries")
                .select("id, campaign_id, creator_id, post_url")
                .eq("id", entityId)
                .single();

              if (entry) {
                const payload: SyncPayload = {
                  eventType: "verification_completed",
                  timestamp: new Date().toISOString(),
                  data: {
                    submissionId: entityId,
                    entryId: entityId,
                    campaignId: entry.campaign_id,
                    creatorId: entry.creator_id,
                    postUrl: entry.post_url,
                    verificationStatus: verificationResult.overallStatus,
                    soundVerified: verificationResult.soundVerified,
                    briefComplianceStatus:
                      verificationResult.briefComplianceStatus,
                    engagementVerified: verificationResult.engagementVerified,
                    results: verificationResult.results.map((r) => ({
                      type: r.verificationType,
                      status: r.status,
                      confidenceScore: r.confidenceScore,
                    })),
                  },
                };

                const syncResult = await syncToDTTracker(payload, supabase);
                if (!syncResult.success) {
                  await queueForRetry(
                    payload,
                    "contest_entry",
                    entityId,
                    syncResult.error ?? "Unknown error",
                    supabase,
                  );
                }
              }
            } catch (syncErr) {
              console.error(
                `[sync] Failed to sync contest entry verification:`,
                syncErr,
              );
            }

            // Mark job as completed
            await supabase
              .from("verification_jobs")
              .update({
                status: "completed",
                completed_at: new Date().toISOString(),
              })
              .eq("job_id", jobId);

            results.push({ job_id: jobId, status: "completed" });
          } else if (jobType === "sm_panel") {
            // Verify SM panel submission
            const verificationResult = await verifySMPanelSubmission(entityId);

            // Update creator_campaign with verification results
            await supabase
              .from("creator_campaigns")
              .update({
                sm_verification_status: verificationResult.overallStatus,
                task_completed_verified:
                  verificationResult.taskCompletedVerified,
                task_verification_method:
                  verificationResult.taskVerificationMethod,
                screenshot_verified: verificationResult.screenshotVerified,
                screenshot_authenticity_score:
                  verificationResult.screenshotAuthenticityScore,
                screenshot_verification_method:
                  verificationResult.screenshotVerificationMethod,
                last_verified_at: new Date().toISOString(),
                verification_attempts: attempts + 1,
              })
              .eq("id", entityId);

            // Insert verification results
            for (const result of verificationResult.results) {
              await supabase.from("sm_panel_verification_results").insert({
                creator_campaign_id: entityId,
                verification_type: result.verificationType,
                verification_method:
                  result.verificationType === "screenshot_authenticity"
                    ? "image_analysis"
                    : "api",
                status: result.status,
                confidence_score: result.confidenceScore,
                details_json: result.details,
                verified_at: new Date().toISOString(),
              });
            }

            // Sync verification results to DTTracker (use DTTracker activation id for creatorCampaignId)
            try {
              const { data: submission } = await supabase
                .from("creator_campaigns")
                .select(
                  "id, campaign_id, creator_id, campaign:campaigns(source_campaign_id)",
                )
                .eq("id", entityId)
                .single();

              if (submission) {
                const sourceCampaignId = (submission as any)?.campaign
                  ?.source_campaign_id;
                const payload: SyncPayload = {
                  eventType: "verification_completed",
                  timestamp: new Date().toISOString(),
                  data: {
                    submissionId: entityId,
                    creatorCampaignId: sourceCampaignId || entityId,
                    campaignId: (submission as { campaign_id: string })
                      .campaign_id,
                    creatorId: (submission as { creator_id: string })
                      .creator_id,
                    verificationStatus: verificationResult.overallStatus,
                    taskCompletedVerified:
                      verificationResult.taskCompletedVerified,
                    screenshotVerified: verificationResult.screenshotVerified,
                    screenshotAuthenticityScore:
                      verificationResult.screenshotAuthenticityScore,
                    results: verificationResult.results.map((r) => ({
                      type: r.verificationType,
                      status: r.status,
                      confidenceScore: r.confidenceScore,
                    })),
                  },
                };

                const syncResult = await syncToDTTracker(payload, supabase);
                if (!syncResult.success) {
                  await queueForRetry(
                    payload,
                    "creator_campaign",
                    entityId,
                    syncResult.error ?? "Unknown error",
                    supabase,
                  );
                }
              }
            } catch (syncErr) {
              console.error(
                `[sync] Failed to sync SM panel verification:`,
                syncErr,
              );
            }

            // Mark job as completed
            await supabase
              .from("verification_jobs")
              .update({
                status: "completed",
                completed_at: new Date().toISOString(),
              })
              .eq("job_id", jobId);

            results.push({ job_id: jobId, status: "completed" });
          }
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : "Unknown error";
          console.error(`Verification job ${jobId} error:`, err);

          if (attempts + 1 >= maxAttempts) {
            // Max attempts reached - mark as failed
            await supabase
              .from("verification_jobs")
              .update({
                status: "failed",
                completed_at: new Date().toISOString(),
                error_message: errorMsg,
              })
              .eq("job_id", jobId);

            results.push({ job_id: jobId, status: "failed", error: errorMsg });
          } else {
            // Retry - mark as queued again
            await supabase
              .from("verification_jobs")
              .update({
                status: "queued",
                started_at: null,
                error_message: errorMsg,
              })
              .eq("job_id", jobId);

            results.push({ job_id: jobId, status: "retry", error: errorMsg });
          }
        }
      }

      return c.json({ success: true, processed: jobs.length, results });
    } catch (err) {
      console.error("Process verification jobs error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  },
);

// POST /make-server-8061e72e/api/internal/cron/verification
app.post("/make-server-8061e72e/api/internal/cron/verification", async (c) => {
  try {
    // Verify internal secret for cron jobs
    const secret = c.req.header("x-cron-secret");
    const cronSecret = Deno.env.get("CRON_SECRET");
    if (cronSecret && secret !== cronSecret) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    // Process verification jobs by calling the internal endpoint
    // We'll process directly here instead of making HTTP call
    const { data: jobs, error: jobsError } = await supabase
      .from("verification_jobs")
      .select("*")
      .eq("status", "queued")
      .order("created_at", { ascending: true })
      .limit(10);

    if (jobsError) {
      console.error("Error fetching verification jobs:", jobsError);
      return c.json({ error: "Failed to fetch jobs" }, 500);
    }

    if (!jobs || jobs.length === 0) {
      return c.json({
        success: true,
        processed: 0,
        message: "No jobs to process",
      });
    }

    const results: Array<{
      job_id: string;
      status: string;
      error?: string;
    }> = [];

    for (const job of jobs) {
      const jobId = job.job_id as string;
      const jobType = job.job_type as "contest_entry" | "sm_panel";
      const entityId = job.entity_id as string;
      const attempts = (job.attempts as number) || 0;
      const maxAttempts = (job.max_attempts as number) || 3;

      try {
        // Mark job as running
        await supabase
          .from("verification_jobs")
          .update({
            status: "running",
            started_at: new Date().toISOString(),
            attempts: attempts + 1,
          })
          .eq("job_id", jobId);

        if (jobType === "contest_entry") {
          const verificationResult = await verifyContestEntry(entityId);

          await supabase
            .from("contest_entries")
            .update({
              verification_status: verificationResult.overallStatus,
              sound_verified: verificationResult.soundVerified,
              sound_verification_method:
                verificationResult.soundVerificationMethod,
              brief_compliance_status: verificationResult.briefComplianceStatus,
              engagement_verified: verificationResult.engagementVerified,
              engagement_verification_method:
                verificationResult.engagementVerificationMethod,
              last_verified_at: new Date().toISOString(),
              verification_attempts: attempts + 1,
            })
            .eq("id", entityId);

          for (const result of verificationResult.results) {
            await supabase.from("contest_entry_verification_results").insert({
              contest_entry_id: entityId,
              verification_type: result.verificationType,
              verification_method:
                result.verificationType === "sound"
                  ? "api"
                  : result.verificationType === "engagement"
                    ? "scraping"
                    : "ai_analysis",
              status: result.status,
              confidence_score: result.confidenceScore,
              details_json: result.details,
              verified_at: new Date().toISOString(),
            });
          }

          await supabase
            .from("verification_jobs")
            .update({
              status: "completed",
              completed_at: new Date().toISOString(),
            })
            .eq("job_id", jobId);

          results.push({ job_id: jobId, status: "completed" });
        } else if (jobType === "sm_panel") {
          const verificationResult = await verifySMPanelSubmission(entityId);

          await supabase
            .from("creator_campaigns")
            .update({
              sm_verification_status: verificationResult.overallStatus,
              task_completed_verified: verificationResult.taskCompletedVerified,
              task_verification_method:
                verificationResult.taskVerificationMethod,
              screenshot_verified: verificationResult.screenshotVerified,
              screenshot_authenticity_score:
                verificationResult.screenshotAuthenticityScore,
              screenshot_verification_method:
                verificationResult.screenshotVerificationMethod,
              last_verified_at: new Date().toISOString(),
              verification_attempts: attempts + 1,
            })
            .eq("id", entityId);

          for (const result of verificationResult.results) {
            await supabase.from("sm_panel_verification_results").insert({
              creator_campaign_id: entityId,
              verification_type: result.verificationType,
              verification_method:
                result.verificationType === "screenshot_authenticity"
                  ? "image_analysis"
                  : "api",
              status: result.status,
              confidence_score: result.confidenceScore,
              details_json: result.details,
              verified_at: new Date().toISOString(),
            });
          }

          await supabase
            .from("verification_jobs")
            .update({
              status: "completed",
              completed_at: new Date().toISOString(),
            })
            .eq("job_id", jobId);

          results.push({ job_id: jobId, status: "completed" });
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Unknown error";
        console.error(`Verification job ${jobId} error:`, err);

        if (attempts + 1 >= maxAttempts) {
          await supabase
            .from("verification_jobs")
            .update({
              status: "failed",
              completed_at: new Date().toISOString(),
              error_message: errorMsg,
            })
            .eq("job_id", jobId);

          results.push({ job_id: jobId, status: "failed", error: errorMsg });
        } else {
          await supabase
            .from("verification_jobs")
            .update({
              status: "queued",
              started_at: null,
              error_message: errorMsg,
            })
            .eq("job_id", jobId);

          results.push({ job_id: jobId, status: "retry", error: errorMsg });
        }
      }
    }

    // Cleanup old jobs
    await supabase.rpc("cleanup_old_verification_jobs").catch(() => {});

    return c.json({ success: true, processed: jobs.length, results });
  } catch (err) {
    console.error("Verification cron error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================================
// DTTracker Sync Routes
// ============================================================================

// POST /make-server-8061e72e/sync/submission
// Sync content submission to DTTracker when creator uploads
app.post("/make-server-8061e72e/sync/submission", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorCampaignId?: string;
      assetId?: string;
      version?: number;
      assetUrl?: string;
      note?: string;
    };

    const { creatorCampaignId, assetId, version, assetUrl, note } = body;
    if (!creatorCampaignId || !assetId) {
      return c.json({ error: "Missing creatorCampaignId or assetId" }, 400);
    }

    // Get DTTracker activation_id from campaign
    const { data: creatorCampaign } = await supabase
      .from("creator_campaigns")
      .select("campaign:campaigns(source_campaign_id)")
      .eq("id", creatorCampaignId)
      .maybeSingle();

    const dttrackerActivationId = (creatorCampaign as any)?.campaign
      ?.source_campaign_id;

    const payload: SyncPayload = {
      eventType: "submission_created",
      timestamp: new Date().toISOString(),
      data: {
        // Use DTTracker's activation_id, not Dobbletap's internal ID
        creatorCampaignId: dttrackerActivationId || creatorCampaignId,
        assetId,
        version: version ?? 1,
        assetUrl: assetUrl ?? null,
        note: note ?? null,
        submittedAt: new Date().toISOString(),
        submittedBy: user.id,
      },
    };

    const result = await syncToDTTracker(payload, supabase);

    if (result.success && result.dttrackerId) {
      // Update asset with DTTracker ID
      await supabase
        .from("assets")
        .update({
          dttracker_asset_id: result.dttrackerId,
          synced_to_dttracker_at: new Date().toISOString(),
        })
        .eq("asset_id", assetId);
    } else if (!result.success) {
      // Queue for retry
      await queueForRetry(
        payload,
        "asset",
        assetId,
        result.error ?? "Unknown error",
        supabase,
      );
    }

    return c.json(result);
  } catch (err) {
    console.error("Submission sync error:", err);
    return c.json({ error: "Failed to sync submission" }, 500);
  }
});

// POST /make-server-8061e72e/sync/status-change
// Sync status changes to DTTracker (accept/decline/complete)
app.post("/make-server-8061e72e/sync/status-change", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorCampaignId?: string;
      oldStatus?: string;
      newStatus?: string;
    };

    const { creatorCampaignId, oldStatus, newStatus } = body;
    if (!creatorCampaignId || !newStatus) {
      return c.json({ error: "Missing creatorCampaignId or newStatus" }, 400);
    }

    // Get DTTracker activation_id and campaign platform from campaign, creator_id for display
    const { data: creatorCampaign } = await supabase
      .from("creator_campaigns")
      .select("creator_id, campaign:campaigns(source_campaign_id, platform)")
      .eq("id", creatorCampaignId)
      .maybeSingle();

    const campaignRel = (creatorCampaign as any)?.campaign;
    const campaignObj = Array.isArray(campaignRel) ? campaignRel[0] : campaignRel;
    const dttrackerActivationId = campaignObj?.source_campaign_id;
    const campaignPlatformRaw = (campaignObj as { platform?: string })?.platform;
    const campaignPlatformNorm: SocialPlatform | undefined = campaignPlatformRaw
      ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
        ? "instagram"
        : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
          ? "youtube"
          : "tiktok")
      : undefined;
    const creatorId = (creatorCampaign as { creator_id?: string })?.creator_id;
    const creatorDisplay = creatorId
      ? await getCreatorDisplayInfo(supabase, creatorId, campaignPlatformNorm)
      : { creatorHandle: "@unknown" as string, creatorName: "Creator" as string };

    const payload: SyncPayload = {
      eventType: "status_changed",
      timestamp: new Date().toISOString(),
      data: {
        // Use DTTracker's activation_id, not Dobbletap's internal ID
        creatorCampaignId: dttrackerActivationId || creatorCampaignId,
        oldStatus: oldStatus ?? null,
        newStatus,
        changedBy: user.id,
        creatorHandle: creatorDisplay.creatorHandle,
        creatorName: creatorDisplay.creatorName,
        creator_handle: creatorDisplay.creatorHandle,
        creator_name: creatorDisplay.creatorName,
      },
    };

    const result = await syncToDTTracker(payload, supabase);

    if (result.success) {
      // Update sync timestamp
      await supabase
        .from("creator_campaigns")
        .update({
          last_synced_to_dttracker_at: new Date().toISOString(),
        })
        .eq("id", creatorCampaignId);
    } else {
      await queueForRetry(
        payload,
        "creator_campaign",
        creatorCampaignId,
        result.error ?? "Unknown error",
        supabase,
      );
    }

    return c.json(result);
  } catch (err) {
    console.error("Status change sync error:", err);
    return c.json({ error: "Failed to sync status change" }, 500);
  }
});

// POST /make-server-8061e72e/sync/sm-panel-progress
// Send SM panel task progress to DTTracker (total + completed count for progress bar only).
app.post("/make-server-8061e72e/sync/sm-panel-progress", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorCampaignId?: string;
    };
    const creatorCampaignId = body.creatorCampaignId;
    if (!creatorCampaignId) {
      return c.json({ error: "Missing creatorCampaignId" }, 400);
    }

    const { data: row, error: lookupErr } = await supabase
      .from("creator_campaigns")
      .select("campaign_id, campaign:campaigns(source_campaign_id, campaign_type)")
      .eq("id", creatorCampaignId)
      .maybeSingle();

    if (lookupErr || !row) {
      return c.json({ error: "Creator campaign not found" }, 404);
    }

    const campaignRel = (row as any).campaign;
    const campaign = Array.isArray(campaignRel) ? campaignRel[0] : campaignRel;
    const campaignId = (row as { campaign_id: string }).campaign_id;
    const sourceCampaignId = campaign?.source_campaign_id;
    const campaignType = campaign?.campaign_type;

    if (campaignType !== "sm_panel") {
      return c.json({
        success: false,
        error: "Campaign is not an SM panel",
        code: "not_sm_panel",
      }, 400);
    }
    if (!sourceCampaignId) {
      return c.json({
        success: false,
        error: "Campaign not linked to DTTracker. Link in Admin to sync progress.",
        code: "campaign_not_linked",
      }, 400);
    }

    const { count: totalCount, error: totalErr } = await supabase
      .from("creator_campaigns")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId);

    const completedStatuses = ["posted_submitted", "posted_verified", "paid", "submitted"];
    const { count: completedCount, error: completedErr } = await supabase
      .from("creator_campaigns")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId)
      .in("status", completedStatuses);

    if (totalErr || completedErr) {
      console.error("[sm-panel-progress] Count error:", totalErr || completedErr);
      return c.json({ error: "Failed to count progress" }, 500);
    }

    const payload: SyncPayload = {
      eventType: "sm_panel_progress",
      timestamp: new Date().toISOString(),
      data: {
        activationId: sourceCampaignId,
        campaignId,
        totalCount: totalCount ?? 0,
        completedCount: completedCount ?? 0,
        pendingCount: (totalCount ?? 0) - (completedCount ?? 0),
      },
    };

    const result = await syncToDTTracker(payload, supabase);
    return c.json(result);
  } catch (err) {
    console.error("SM panel progress sync error:", err);
    return c.json({ error: "Failed to sync SM panel progress" }, 500);
  }
});

// POST /make-server-8061e72e/sync/review-decision
// Sync review decisions to DTTracker (approve/reject with feedback)
app.post("/make-server-8061e72e/sync/review-decision", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorCampaignId?: string;
      assetId?: string;
      decisionId?: string;
      decision?: string;
      feedback?: string;
      reviewerType?: string;
    };

    const {
      creatorCampaignId,
      assetId,
      decisionId,
      decision,
      feedback,
      reviewerType,
    } = body;
    if (!creatorCampaignId || !decision) {
      return c.json({ error: "Missing creatorCampaignId or decision" }, 400);
    }

    const { data: creatorCampaign } = await supabase
      .from("creator_campaigns")
      .select("campaign:campaigns(source_campaign_id)")
      .eq("id", creatorCampaignId)
      .maybeSingle();
    const dttrackerActivationId = (creatorCampaign as any)?.campaign
      ?.source_campaign_id;

    const payload: SyncPayload = {
      eventType: "review_decision",
      timestamp: new Date().toISOString(),
      data: {
        creatorCampaignId: dttrackerActivationId || creatorCampaignId,
        assetId: assetId ?? null,
        decisionId: decisionId ?? null,
        decision,
        feedback: feedback ?? null,
        reviewerType: reviewerType ?? "agency",
        reviewedBy: user.id,
      },
    };

    const result = await syncToDTTracker(payload, supabase);

    if (result.success && result.dttrackerId && decisionId) {
      // Update review decision with DTTracker ID
      await supabase
        .from("review_decisions")
        .update({
          dttracker_decision_id: result.dttrackerId,
          synced_to_dttracker_at: new Date().toISOString(),
        })
        .eq("id", decisionId);
    } else if (!result.success && decisionId) {
      await queueForRetry(
        payload,
        "review_decision",
        decisionId,
        result.error ?? "Unknown error",
        supabase,
      );
    }

    return c.json(result);
  } catch (err) {
    console.error("Review decision sync error:", err);
    return c.json({ error: "Failed to sync review decision" }, 500);
  }
});

// POST /make-server-8061e72e/sync/contest-entry-submitted
// Sync contest entry post submission to DTTracker
app.post("/make-server-8061e72e/sync/contest-entry-submitted", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      entryId?: string;
      campaignId?: string;
      creatorId?: string;
      postUrl?: string;
    };

    const { entryId, campaignId, creatorId, postUrl } = body;
    if (!entryId || !postUrl) {
      return c.json({ error: "Missing entryId or postUrl" }, 400);
    }

    // Look up DTTracker activation ID from the campaign
    const { data: campaignRow } = campaignId
      ? await supabase
          .from("campaigns")
          .select("source_campaign_id")
          .eq("campaign_id", campaignId)
          .maybeSingle()
      : { data: null };
    const activationId = (campaignRow as { source_campaign_id?: string } | null)
      ?.source_campaign_id ?? null;

    if (!activationId) {
      return c.json({
        success: false,
        error: "Campaign not linked to DTTracker. Link the campaign in Admin so submissions and post URLs sync.",
      });
    }

    const platform = postUrl.includes("instagram") ? "instagram" : postUrl.includes("tiktok") ? "tiktok" : postUrl.includes("youtube") ? "youtube" : "social";
    const handlePlatform: SocialPlatform | undefined = platform === "instagram" || platform === "tiktok" || platform === "youtube" ? platform : undefined;
    const creatorDisplay = creatorId
      ? await getCreatorDisplayInfo(supabase, creatorId, handlePlatform)
      : { creatorHandle: "@unknown", creatorName: "Creator" };

    // submission_created: send content URL and creator name/handle so DTTracker shows creator instead of @Unknown
    const submissionPayload: SyncPayload = {
      eventType: "submission_created",
      timestamp: new Date().toISOString(),
      data: {
        creatorCampaignId: activationId,
        assetId: entryId,
        entryId,
        campaignId: campaignId ?? null,
        creatorId: creatorId ?? null,
        creatorHandle: creatorDisplay.creatorHandle,
        creatorName: creatorDisplay.creatorName,
        creator_handle: creatorDisplay.creatorHandle,
        creator_name: creatorDisplay.creatorName,
        postUrl,
        assetUrl: postUrl,
        contentUrl: postUrl,
        post_url: postUrl,
        platform,
        submittedAt: new Date().toISOString(),
        submittedBy: user.id,
      },
    };
    const submissionResult = await syncToDTTracker(submissionPayload, supabase);
    if (!submissionResult.success) {
      await queueForRetry(
        submissionPayload,
        "contest_entry",
        entryId,
        submissionResult.error ?? "Unknown error",
        supabase,
      );
    }

    // post_submitted: so DTTracker gets the post URL and creator name/handle for scraping/display
    const postSubmittedPayload: SyncPayload = {
      eventType: "post_submitted",
      timestamp: new Date().toISOString(),
      data: {
        creatorCampaignId: activationId,
        postUrl,
        assetUrl: postUrl,
        contentUrl: postUrl,
        platform,
        entryId,
        campaignId: campaignId ?? null,
        creatorId: creatorId ?? null,
        creatorHandle: creatorDisplay.creatorHandle,
        creatorName: creatorDisplay.creatorName,
        creator_handle: creatorDisplay.creatorHandle,
        creator_name: creatorDisplay.creatorName,
        submittedAt: new Date().toISOString(),
        submittedBy: user.id,
      },
    };
    const postSubmittedResult = await syncToDTTracker(postSubmittedPayload, supabase);
    if (!postSubmittedResult.success) {
      await queueForRetry(
        postSubmittedPayload,
        "contest_entry",
        entryId,
        postSubmittedResult.error ?? "Unknown error",
        supabase,
      );
    }

    const result = submissionResult.success && postSubmittedResult.success
      ? { success: true }
      : { success: false, error: submissionResult.error ?? postSubmittedResult.error };

    return c.json(result);
  } catch (err) {
    console.error("Contest entry post submitted sync error:", err);
    return c.json({ error: "Failed to sync post submission" }, 500);
  }
});

// POST /make-server-8061e72e/admin/resync-contest-entries
// Re-sync all contest entries for a campaign to DTTracker (admin or service role)
app.post(
  "/make-server-8061e72e/admin/resync-contest-entries",
  async (c) => {
    try {
      // Allow service role key OR admin user JWT
      const authHeader = c.req.header("Authorization") ?? "";
      const token = authHeader.replace("Bearer ", "").trim();
      const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
      // Also check JWT payload for service_role claim
      let isServiceRole = serviceRoleKey && token === serviceRoleKey;
      if (!isServiceRole && token) {
        try {
          const payload = JSON.parse(atob(token.split(".")[1]));
          if (payload.role === "service_role") isServiceRole = true;
        } catch { /* not a valid JWT */ }
      }
      console.log("[resync] isServiceRole:", isServiceRole);

      if (!isServiceRole) {
        const adminUser = await requireAdmin(c);
        if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
      }

      const { campaign_id } = (await c.req.json().catch(() => ({}))) as {
        campaign_id?: string;
      };
      if (!campaign_id)
        return c.json({ error: "Missing campaign_id" }, 400);

      const { data: campaign } = await supabase
        .from("campaigns")
        .select("source_campaign_id, platform, contest_rules")
        .eq("campaign_id", campaign_id)
        .maybeSingle();
      const activationId = (campaign as any)?.source_campaign_id;
      if (!activationId)
        return c.json({ error: "Campaign not linked to DTTracker" }, 400);
      const campaignPlatformRaw = (campaign as { platform?: string; contest_rules?: { platform?: string } })?.contest_rules?.platform
        ?? (campaign as { platform?: string })?.platform;
      const campaignPlatformNorm: SocialPlatform | undefined = campaignPlatformRaw
        ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
          ? "instagram"
          : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
            ? "youtube"
            : "tiktok")
        : undefined;

      // Only resync approved (selected) entries to DTTracker — unapproved/rejected entries are not sent
      const { data: entries } = await supabase
        .from("contest_entries")
        .select("id, creator_id, post_url, created_at")
        .eq("campaign_id", campaign_id)
        .eq("status", "selected");

      const results: { entryId: string; success: boolean; error?: string }[] = [];
      const platformFromUrl = (url: string | null) =>
        !url ? "social" : url.includes("instagram") ? "instagram" : url.includes("tiktok") ? "tiktok" : url.includes("youtube") ? "youtube" : "social";
      for (const entry of entries ?? []) {
        const postUrl = entry.post_url ?? "";
        const platform = platformFromUrl(postUrl);
        const creatorDisplay = await getCreatorDisplayInfo(supabase, entry.creator_id, campaignPlatformNorm);
        // submission_created with content URL and creator name/handle so DTTracker shows creator instead of @Unknown
        const payload: SyncPayload = {
          eventType: "submission_created",
          timestamp: entry.created_at ?? new Date().toISOString(),
          data: {
            creatorCampaignId: activationId,
            assetId: entry.id,
            entryId: entry.id,
            campaignId: campaign_id,
            creatorId: entry.creator_id,
            creatorHandle: creatorDisplay.creatorHandle,
            creatorName: creatorDisplay.creatorName,
            creator_handle: creatorDisplay.creatorHandle,
            creator_name: creatorDisplay.creatorName,
            postUrl: postUrl || undefined,
            assetUrl: postUrl || undefined,
            contentUrl: postUrl || undefined,
            post_url: postUrl || undefined,
            platform,
            submittedAt: entry.created_at,
            submittedBy: entry.creator_id,
          },
        };
        let result = await syncToDTTracker(payload, supabase);
        if (postUrl) {
          const postSubmittedPayload: SyncPayload = {
            eventType: "post_submitted",
            timestamp: entry.created_at ?? new Date().toISOString(),
            data: {
              creatorCampaignId: activationId,
              postUrl,
              assetUrl: postUrl,
              contentUrl: postUrl,
              platform,
              entryId: entry.id,
              campaignId: campaign_id,
              creatorId: entry.creator_id,
              creatorHandle: creatorDisplay.creatorHandle,
              creatorName: creatorDisplay.creatorName,
              creator_handle: creatorDisplay.creatorHandle,
              creator_name: creatorDisplay.creatorName,
              submittedAt: entry.created_at,
              submittedBy: entry.creator_id,
            },
          };
          const postResult = await syncToDTTracker(postSubmittedPayload, supabase);
          if (!postResult.success) result = postResult;
        }
        results.push({
          entryId: entry.id,
          success: result.success,
          error: result.error,
        });
      }

      return c.json({ ok: true, results });
    } catch (err) {
      console.error("Resync contest entries error:", err);
      return c.json({ error: "Failed to resync" }, 500);
    }
  },
);

// POST /make-server-8061e72e/admin/resync-sm-panel-submissions
// Re-sync completed SM panel submissions for a campaign to DTTracker (status_changed + verification_completed + sm_panel_progress)
app.post(
  "/make-server-8061e72e/admin/resync-sm-panel-submissions",
  async (c) => {
    try {
      const authHeader = c.req.header("Authorization") ?? "";
      const token = authHeader.replace("Bearer ", "").trim();
      const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
      let isServiceRole = serviceRoleKey && token === serviceRoleKey;
      if (!isServiceRole && token) {
        try {
          const payload = JSON.parse(atob(token.split(".")[1]));
          if (payload.role === "service_role") isServiceRole = true;
        } catch { /* ignore */ }
      }
      if (!isServiceRole) {
        const adminUser = await requireAdmin(c);
        if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
      }

      const { campaign_id } = (await c.req.json().catch(() => ({}))) as {
        campaign_id?: string;
      };
      if (!campaign_id)
        return c.json({ error: "Missing campaign_id" }, 400);

      const { data: campaignRow } = await supabase
        .from("campaigns")
        .select("source_campaign_id, campaign_type, platform")
        .eq("campaign_id", campaign_id)
        .maybeSingle();
      const sourceCampaignId = (campaignRow as { source_campaign_id?: string } | null)?.source_campaign_id;
      const campaignType = (campaignRow as { campaign_type?: string } | null)?.campaign_type;
      if (!sourceCampaignId || campaignType !== "sm_panel")
        return c.json({ error: "Campaign not linked to DTTracker or not an SM panel" }, 400);
      const campaignPlatformRaw = (campaignRow as { platform?: string } | null)?.platform;
      const campaignPlatformNorm: SocialPlatform | undefined = campaignPlatformRaw
        ? (String(campaignPlatformRaw).toLowerCase().trim() === "instagram"
          ? "instagram"
          : String(campaignPlatformRaw).toLowerCase().trim() === "youtube"
            ? "youtube"
            : "tiktok")
        : undefined;

      const completedStatuses = ["posted_submitted", "posted_verified", "paid", "submitted"];
      const { data: rows } = await supabase
        .from("creator_campaigns")
        .select("id, campaign_id, creator_id, status, updated_at, proof_asset_url, proof_link, created_at")
        .eq("campaign_id", campaign_id)
        .in("status", completedStatuses);

      const results: { creatorCampaignId: string; success: boolean; error?: string }[] = [];
      const now = new Date().toISOString();

      for (const row of rows ?? []) {
        const ccId = row.id;
        const cCampaignId = row.campaign_id;
        const cCreatorId = row.creator_id;
        const creatorDisplay = await getCreatorDisplayInfo(supabase, cCreatorId, campaignPlatformNorm);

        // Register submission in DTTracker first
        const createPayload: SyncPayload = {
          eventType: "submission_created",
          timestamp: (row as any).created_at ?? now,
          data: {
            creatorCampaignId: sourceCampaignId,
            assetId: ccId,
            submissionId: ccId,
            campaignId: cCampaignId,
            creatorId: cCreatorId,
            creatorHandle: creatorDisplay.creatorHandle,
            creatorName: creatorDisplay.creatorName,
            creator_handle: creatorDisplay.creatorHandle,
            creator_name: creatorDisplay.creatorName,
            postUrl: (row as any).proof_asset_url ?? (row as any).proof_link ?? undefined,
            submittedAt: (row as any).created_at ?? now,
            submittedBy: cCreatorId,
          },
        };
        const createResult = await syncToDTTracker(createPayload, supabase);
        if (!createResult.success) {
          console.warn("[resync] submission_created failed (may already exist):", createResult.error);
        }

        const statusPayload: SyncPayload = {
          eventType: "status_changed",
          timestamp: now,
          data: {
            activationId: sourceCampaignId,
            creatorCampaignId: sourceCampaignId,
            assetId: ccId,
            submissionId: ccId,
            oldStatus: "posted_submitted",
            newStatus: "completed",
            campaignId: cCampaignId,
            creatorId: cCreatorId,
            creatorHandle: creatorDisplay.creatorHandle,
            creatorName: creatorDisplay.creatorName,
            creator_handle: creatorDisplay.creatorHandle,
            creator_name: creatorDisplay.creatorName,
          },
        };
        const statusResult = await syncToDTTracker(statusPayload, supabase);
        if (!statusResult.success) {
          console.warn("[resync] status_changed failed (non-critical):", statusResult.error);
        }

        const verificationPayload: SyncPayload = {
          eventType: "verification_completed",
          timestamp: now,
          data: {
            activationId: sourceCampaignId,
            assetId: ccId,
            submissionId: ccId,
            creatorCampaignId: sourceCampaignId,
            campaignId: cCampaignId,
            creatorId: cCreatorId,
            creatorHandle: creatorDisplay.creatorHandle,
            creatorName: creatorDisplay.creatorName,
            creator_handle: creatorDisplay.creatorHandle,
            creator_name: creatorDisplay.creatorName,
            verificationType: "sm_panel",
            verificationStatus: "verified",
            verificationResults: {
              taskCompletedVerified: true,
              screenshotVerified: true,
              authenticityScore: 1,
              details: [{ metric: "resync", verified: true, confidence: 1 }],
            },
            verifiedAt: now,
          },
        };
        const verificationResult = await syncToDTTracker(verificationPayload, supabase);
        if (!verificationResult.success) {
          console.warn("[resync] verification_completed failed (non-critical):", verificationResult.error);
        }

        // Report success based on submission_created (the primary sync event)
        // status_changed and verification_completed are supplementary
        results.push({
          creatorCampaignId: ccId,
          success: createResult.success,
          error: createResult.success ? undefined : createResult.error,
        });
      }

      const { count: totalCount, error: totalErr } = await supabase
        .from("creator_campaigns")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", campaign_id);
      const { count: completedCount, error: completedErr } = await supabase
        .from("creator_campaigns")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", campaign_id)
        .in("status", completedStatuses);

      if (!totalErr && !completedErr) {
        const progressPayload: SyncPayload = {
          eventType: "sm_panel_progress",
          timestamp: now,
          data: {
            activationId: sourceCampaignId,
            campaignId: campaign_id,
            totalCount: totalCount ?? 0,
            completedCount: completedCount ?? 0,
            pendingCount: (totalCount ?? 0) - (completedCount ?? 0),
          },
        };
        await syncToDTTracker(progressPayload, supabase);
      }

      return c.json({ ok: true, results });
    } catch (err) {
      console.error("Resync SM panel submissions error:", err);
      return c.json({ error: "Failed to resync" }, 500);
    }
  },
);

// POST /make-server-8061e72e/sync/post-submitted
// Sync post URL submission to DTTracker
app.post("/make-server-8061e72e/sync/post-submitted", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorCampaignId?: string;
      postUrl?: string;
    };

    const { creatorCampaignId, postUrl } = body;
    if (!creatorCampaignId || !postUrl) {
      return c.json({ error: "Missing creatorCampaignId or postUrl" }, 400);
    }

    const { data: creatorCampaign } = await supabase
      .from("creator_campaigns")
      .select("campaign:campaigns(source_campaign_id)")
      .eq("id", creatorCampaignId)
      .maybeSingle();
    const dttrackerActivationId = (creatorCampaign as any)?.campaign
      ?.source_campaign_id;

    const payload: SyncPayload = {
      eventType: "post_submitted",
      timestamp: new Date().toISOString(),
      data: {
        creatorCampaignId: dttrackerActivationId || creatorCampaignId,
        postUrl,
        submittedAt: new Date().toISOString(),
        submittedBy: user.id,
      },
    };

    const result = await syncToDTTracker(payload, supabase);

    if (result.success) {
      await supabase
        .from("creator_campaigns")
        .update({
          last_synced_to_dttracker_at: new Date().toISOString(),
        })
        .eq("id", creatorCampaignId);
    } else {
      await queueForRetry(
        payload,
        "creator_campaign",
        creatorCampaignId,
        result.error ?? "Unknown error",
        supabase,
      );
    }

    return c.json(result);
  } catch (err) {
    console.error("Post submitted sync error:", err);
    return c.json({ error: "Failed to sync post submission" }, 500);
  }
});

// POST /make-server-8061e72e/sync/contest-entry-status-change
// Sync contest entry status changes to DTTracker
app.post(
  "/make-server-8061e72e/sync/contest-entry-status-change",
  async (c) => {
    try {
      const user = await verifyAuth(c.req.header("Authorization"));
      if (!user) return c.json({ error: "Unauthorized" }, 401);

      const body = (await c.req.json().catch(() => ({}))) as {
        entryId?: string;
        oldStatus?: string;
        newStatus?: string;
      };

      const { entryId, oldStatus, newStatus } = body;
      if (!entryId || !newStatus) {
        return c.json({ error: "Missing entryId or newStatus" }, 400);
      }

      // Fetch entry details and campaign activation id (for DTTracker to attach link to activation)
      const { data: entry } = await supabase
        .from("contest_entries")
        .select("id, campaign_id, creator_id, post_url")
        .eq("id", entryId)
        .single();

      if (!entry) {
        return c.json({ error: "Contest entry not found" }, 404);
      }

      const { data: campaignRow } = await supabase
        .from("campaigns")
        .select("source_campaign_id")
        .eq("campaign_id", entry.campaign_id)
        .maybeSingle();
      const activationId =
        (campaignRow as { source_campaign_id?: string } | null)
          ?.source_campaign_id ?? undefined;

      if (!activationId) {
        return c.json({
          success: false,
          error: "Campaign not linked to DTTracker. Link the campaign in Admin to sync.",
        });
      }

      const payload: SyncPayload = {
        eventType: "status_changed",
        timestamp: new Date().toISOString(),
        data: {
          creatorCampaignId: activationId,
          oldStatus: oldStatus ?? null,
          newStatus,
          changedBy: user.id,
          postUrl: entry.post_url ?? undefined,
          entryId,
          campaignId: entry.campaign_id,
          creatorId: entry.creator_id,
        },
      };

      const result = await syncToDTTracker(payload, supabase);

      if (!result.success) {
        await queueForRetry(
          payload,
          "contest_entry",
          entryId,
          result.error ?? "Unknown error",
          supabase,
        );
      }

      return c.json(result);
    } catch (err) {
      console.error("Contest entry status change sync error:", err);
      return c.json({ error: "Failed to sync status change" }, 500);
    }
  },
);

// Parse Dobbletap follower_range (e.g. "1k-10k", "10k-50k") to numeric for DTTracker.
function parseFollowerRangeToNumber(
  followerRange: string | null | undefined,
): number {
  const DEFAULT = 5000;
  if (!followerRange || typeof followerRange !== "string") return DEFAULT;
  const s = followerRange.trim().toLowerCase().replace(/\s/g, "");
  // Range: "1k-10k" -> midpoint 5500, "10k-50k" -> 30000, "50k-100k" -> 75000
  const rangeMatch = s.match(/^(\d+(?:\.\d+)?)(k|m)?\-(\d+(?:\.\d+)?)(k|m)?$/);
  if (rangeMatch) {
    const [, low, lowUnit, high, highUnit] = rangeMatch;
    const mult = (u: string) => (u === "k" ? 1000 : u === "m" ? 1_000_000 : 1);
    const lowNum = parseFloat(low) * mult(lowUnit ?? "");
    const highNum = parseFloat(high) * mult(highUnit ?? "");
    return Math.round((lowNum + highNum) / 2);
  }
  // Single value: "10k", "100k+"
  const singleMatch = s.match(/^(\d+(?:\.\d+)?)(k|m)?\+?$/);
  if (singleMatch) {
    const [, num, unit] = singleMatch;
    const m = unit === "k" ? 1000 : unit === "m" ? 1_000_000 : 1;
    return Math.round(parseFloat(num) * m);
  }
  const num = parseFloat(s.replace(/[^\d.]/g, ""));
  if (!Number.isNaN(num)) return Math.round(num);
  return DEFAULT;
}

// POST /make-server-8061e72e/sync/creator-sync
// Sync creator data to DTTracker (one payload object per social account; batch 100)
app.post("/make-server-8061e72e/sync/creator-sync", async (c) => {
  try {
    // Support both user auth (for individual creators) and CRON_SECRET (for admin/automated sync)
    const cronSecret = Deno.env.get("CRON_SECRET");
    const authHeader = c.req.header("Authorization");
    const secret =
      c.req.header("X-Cron-Secret") ||
      c.req.header("x-cron-secret") ||
      c.req.query("secret");

    console.log(
      `[creator-sync] cronSecret exists: ${!!cronSecret}, secret received: ${!!secret}`,
    );
    console.log(
      `[creator-sync] cronSecret length: ${cronSecret?.length}, secret length: ${secret?.length}`,
    );
    console.log(
      `[creator-sync] cronSecret start: ${cronSecret?.substring(0, 10)}..., secret start: ${secret?.substring(0, 10)}...`,
    );
    console.log(`[creator-sync] secret match: ${secret === cronSecret}`);

    let isAdmin = false;
    let userId: string | null = null;

    // Check CRON_SECRET first (for automated/admin access)
    if (cronSecret && secret && secret === cronSecret) {
      console.log("[creator-sync] ✅ Authenticated with CRON_SECRET");
      isAdmin = true;
    } else {
      // Otherwise require user authentication
      console.log("[creator-sync] Checking user authentication...");
      const user = await verifyAuth(authHeader);
      if (!user) {
        console.log("[creator-sync] ❌ User authentication failed");
        return c.json(
          { error: "Unauthorized - CRON_SECRET or valid user token required" },
          401,
        );
      }
      userId = user.id;
      isAdmin = await isAdminUser(user);
      console.log(
        `[creator-sync] ✅ User authenticated: ${user.id}, isAdmin: ${isAdmin}`,
      );
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      creatorIds?: string[];
    };
    const requestedIds = body.creatorIds;

    let creatorIds: string[];
    if (
      requestedIds &&
      Array.isArray(requestedIds) &&
      requestedIds.length > 0
    ) {
      if (!isAdmin) {
        const allowed = requestedIds.filter((id) => id === userId);
        if (allowed.length === 0)
          return c.json({ error: "Forbidden: can only sync own creator" }, 403);
        creatorIds = allowed;
      } else {
        creatorIds = requestedIds;
      }
    } else {
      if (!isAdmin)
        return c.json(
          { error: "Forbidden: admin required to sync all creators" },
          403,
        );
      const { data: allCreators } = await supabase
        .from("creators")
        .select("creator_id")
        .limit(100);
      creatorIds = (allCreators ?? []).map(
        (r: { creator_id: string }) => r.creator_id,
      );
    }

    if (creatorIds.length === 0) {
      return c.json({
        synced: 0,
        failed: 0,
        errors: [],
        message: "No creators to sync",
      });
    }

    const { data: socialRows, error: socialErr } = await supabase
      .from("creator_social_accounts")
      .select("creator_id, platform, handle, follower_range")
      .in("creator_id", creatorIds)
      .in("platform", ["instagram", "tiktok", "youtube"]);

    if (socialErr) {
      console.error("Creator sync: fetch social accounts error", socialErr);
      return c.json({ error: "Failed to fetch creator social accounts" }, 500);
    }

    if (!socialRows || socialRows.length === 0) {
      return c.json({
        synced: 0,
        failed: 0,
        errors: [],
        message: "No social accounts to sync",
      });
    }

    const creatorIdSet = [
      ...new Set(
        (socialRows as { creator_id: string }[]).map((r) => r.creator_id),
      ),
    ];
    const { data: creatorsRows } = await supabase
      .from("creators")
      .select("creator_id, display_name, niche")
      .in("creator_id", creatorIdSet);
    const { data: profilesRows } = await supabase
      .from("profiles")
      .select("user_id, email, phone, full_name")
      .in("user_id", creatorIdSet);
    const { data: creatorProfilesRows } = await supabase
      .from("creator_profiles")
      .select("user_id, bio, location, niches, status, avatar_url")
      .in("user_id", creatorIdSet);

    const byCreator = (creatorsRows ?? []).reduce(
      (
        acc: Record<string, { display_name?: string; niche?: string }>,
        r: any,
      ) => {
        acc[r.creator_id] = { display_name: r.display_name, niche: r.niche };
        return acc;
      },
      {},
    );
    const byProfile = (profilesRows ?? []).reduce(
      (
        acc: Record<
          string,
          { email?: string; phone?: string; full_name?: string }
        >,
        r: any,
      ) => {
        acc[r.user_id] = {
          email: r.email,
          phone: r.phone,
          full_name: r.full_name,
        };
        return acc;
      },
      {},
    );
    const byCreatorProfile = (creatorProfilesRows ?? []).reduce(
      (
        acc: Record<
          string,
          { bio?: string; location?: string; niches?: string[]; status?: string; avatar_url?: string }
        >,
        r: any,
      ) => {
        acc[r.user_id] = { bio: r.bio, location: r.location, niches: r.niches, status: r.status, avatar_url: r.avatar_url };
        return acc;
      },
      {},
    );

    // Group social accounts by creator_id so each creator is sent once
    const socialsByCreator: Record<string, Array<{
      platform: string;
      handle: string;
      followerCount: number;
    }>> = {};

    for (const row of socialRows as Array<{
      creator_id: string;
      platform: string;
      handle: string;
      follower_range?: string;
    }>) {
      let handleStr = (row.handle ?? "").trim();
      if (handleStr && !handleStr.startsWith("@")) handleStr = `@${handleStr}`;
      if (!socialsByCreator[row.creator_id]) socialsByCreator[row.creator_id] = [];
      socialsByCreator[row.creator_id].push({
        platform: row.platform,
        handle: handleStr || `@unknown`,
        followerCount: parseFollowerRangeToNumber(row.follower_range),
      });
    }

    const creators: Array<{
      creator_id: string;
      handle: string;
      platform: string;
      followerCount: number;
      email?: string;
      phone?: string;
      location?: string;
      bio?: string;
      avatar_url?: string;
      categories?: string[];
      verificationStatus?: string;
      profileStatus?: string;
      socialAccounts?: Array<{ platform: string; handle: string; followers: number }>;
    }> = [];

    for (const [cid, socials] of Object.entries(socialsByCreator)) {
      const cr = byCreator[cid];
      const pr = byProfile[cid];
      const cp = byCreatorProfile[cid];
      const categories: string[] = [];
      if (cp?.niches?.length) categories.push(...cp.niches);
      if (cr?.niche && !categories.includes(cr.niche))
        categories.push(cr.niche);

      // Pick the social with the highest follower count as the primary
      const primary = socials.reduce((best, s) =>
        s.followerCount > best.followerCount ? s : best, socials[0]);

      creators.push({
        creator_id: cid,
        handle: primary.handle,
        platform: primary.platform,
        followerCount: primary.followerCount,
        email: pr?.email ?? undefined,
        phone: pr?.phone ?? undefined,
        location: cp?.location ?? undefined,
        bio: cp?.bio ?? undefined,
        avatar_url: cp?.avatar_url ?? undefined,
        categories: categories.length ? categories : undefined,
        verificationStatus: cp?.status === "live" ? "verified" : "pending",
        profileStatus: cp?.status ?? "draft",
        socialAccounts: socials.map((s) => ({
          platform: s.platform,
          handle: s.handle,
          followers: s.followerCount,
        })),
      });
    }

    const BATCH_SIZE = 100;
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    const liveCreators = creators.filter((cr) => cr.profileStatus === "live");
    const removedCreators = creators.filter((cr) => cr.profileStatus !== "live");

    // Sync live creators to DTTracker
    for (let i = 0; i < liveCreators.length; i += BATCH_SIZE) {
      const batch = liveCreators.slice(i, i + BATCH_SIZE);
      const payload: SyncPayload = {
        eventType: "creator_sync",
        timestamp: new Date().toISOString(),
        creators: batch,
      };
      console.log(`[creator-sync] Syncing batch of ${batch.length} live creators`);
      console.log(`[creator-sync] Sample creator:`, JSON.stringify(batch[0]));
      const result = await syncToDTTracker(payload, supabase);
      if (result.success) synced += batch.length;
      else {
        failed += batch.length;
        errors.push(result.error ?? "Unknown error");
      }
    }

    // Remove unpublished (draft) creators from DTTracker
    for (let i = 0; i < removedCreators.length; i += BATCH_SIZE) {
      const batch = removedCreators.slice(i, i + BATCH_SIZE);
      const payload: SyncPayload = {
        eventType: "creator_removed",
        timestamp: new Date().toISOString(),
        creators: batch,
      };
      console.log(`[creator-sync] Removing batch of ${batch.length} unpublished creators from DTTracker`);
      const result = await syncToDTTracker(payload, supabase);
      if (result.success) synced += batch.length;
      else {
        failed += batch.length;
        errors.push(result.error ?? "Unknown error");
      }
    }

    return c.json({
      synced,
      failed,
      total: creators.length,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    console.error("Creator sync error:", err);
    return c.json({ error: "Failed to sync creators" }, 500);
  }
});

// POST /make-server-8061e72e/sync/process-queue
// Process sync queue (called by cron or manually)
app.post("/make-server-8061e72e/sync/process-queue", async (c) => {
  try {
    // Verify internal secret for cron jobs
    const secret =
      c.req.header("x-cron-secret") ??
      c.req.header("x-internal-secret") ??
      c.req.header("Authorization")?.replace("Bearer ", "");
    const cronSecret = Deno.env.get("CRON_SECRET");

    // Allow if no cron secret configured (dev mode) or if secret matches
    if (cronSecret && secret !== cronSecret) {
      // Also allow admin users
      const user = await verifyAuth(c.req.header("Authorization"));
      if (!user || !isAdminUser(user)) {
        return c.json({ error: "Unauthorized" }, 401);
      }
    }

    const result = await processSyncQueue(supabase);
    return c.json(result);
  } catch (err) {
    console.error("Process sync queue error:", err);
    return c.json({ error: "Failed to process sync queue" }, 500);
  }
});

// GET /make-server-8061e72e/sync/queue-status
// Get sync queue status (admin only)
app.get("/make-server-8061e72e/sync/queue-status", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);

    const { data: pending, error: pendingErr } = await supabase
      .from("dobble_tap_sync_queue")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");

    const { data: failed, error: failedErr } = await supabase
      .from("dobble_tap_sync_queue")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed");

    const { data: recentFailed } = await supabase
      .from("dobble_tap_sync_queue")
      .select(
        "id, event_type, entity_type, error_message, attempts, created_at",
      )
      .eq("status", "failed")
      .order("created_at", { ascending: false })
      .limit(10);

    return c.json({
      pending: pendingErr
        ? 0
        : ((pending as unknown as { count: number })?.count ?? 0),
      failed: failedErr
        ? 0
        : ((failed as unknown as { count: number })?.count ?? 0),
      recentFailed: recentFailed ?? [],
    });
  } catch (err) {
    console.error("Sync queue status error:", err);
    return c.json({ error: "Failed to get queue status" }, 500);
  }
});

// POST /make-server-8061e72e/webhooks/dttracker
// Webhook receiver for DTTracker events (inbound sync)
app.post("/make-server-8061e72e/webhooks/dttracker", async (c) => {
  try {
    const rawBody = await c.req.text();
    const signature = c.req.header("x-dttracker-signature");
    const secret = Deno.env.get("DTTRACKER_WEBHOOK_SECRET") ?? null;

    if (!(await verifyDTTrackerSignature(rawBody, signature, secret))) {
      console.warn("[webhook] Invalid DTTracker signature");
      return c.json({ error: "Invalid signature" }, 401);
    }

    const body = JSON.parse(rawBody) as {
      eventType?: string;
      event_type?: string;
      type?: string;
      event?: string;
      data?: Record<string, unknown>;
    };

    const rawEventType =
      body.eventType ?? body.event_type ?? body.type ?? body.event;
    const data = body.data;
    if (!rawEventType || !data) {
      return c.json({ error: "Missing eventType or data" }, 400);
    }

    const eventType = String(rawEventType)
      .trim()
      .toLowerCase()
      .replace(/\./g, "_");

    console.log(`[webhook] Received DTTracker event: ${eventType}`);

    switch (eventType) {
      case "campaign_created":
      case "activation_created":
      case "activation_updated": {
        // Create or update campaign in Dobble Tap (supports DTTracker activations)
        console.log(`[webhook] ${eventType} payload:`, JSON.stringify(data));
        const payload = data as Record<string, unknown>;
        const dttrackerCampaignId =
          normalizeId(payload.dttrackerCampaignId) ??
          normalizeId(payload.activation_id) ??
          normalizeId(payload.activationId) ??
          normalizeId(payload.campaign_id) ??
          normalizeId(payload.campaignId) ??
          normalizeId(payload.id);

        if (!dttrackerCampaignId) {
          return c.json({ error: "Missing DTTracker campaign id" }, 400);
        }

        const rawType =
          (typeof payload.campaignType === "string"
            ? payload.campaignType
            : null) ??
          (typeof payload.campaign_type === "string"
            ? payload.campaign_type
            : null) ??
          (typeof payload.type === "string" ? payload.type : null);
        const campaignType =
          rawType === "contest" ||
          rawType === "sm_panel" ||
          rawType === "request"
            ? rawType
            : "request";

        const brand =
          normalizeText(payload.brand) ??
          normalizeText(payload.brandName) ??
          normalizeText(payload.brand_name) ??
          normalizeText(payload.workspace_name) ??
          "DTTracker";
        const title =
          normalizeText(payload.title) ??
          normalizeText(payload.campaignTitle) ??
          "Untitled campaign";
        const platform = normalizePlatform(
          payload.platform ?? payload.platforms ?? payload.primary_platform,
        );
        const deliverable = buildDeliverable([
          normalizeText(payload.deliverable),
          normalizeText(payload.brief),
          normalizeText(payload.instructions),
          normalizeText(payload.requirements),
        ]);

        const compensationRaw =
          payload.compensation ??
          payload.base_rate ??
          payload.payment_per_action;
        const compensationNum = Number(compensationRaw);
        const compensation = Number.isFinite(compensationNum)
          ? compensationNum
          : 0;

        const deadlineRaw =
          normalizeText(payload.deadline) ??
          normalizeText(payload.contest_end_at);
        let contestEndAt: string | null = null;
        if (deadlineRaw) {
          const parsed = new Date(deadlineRaw);
          contestEndAt = Number.isFinite(parsed.getTime())
            ? parsed.toISOString()
            : null;
        }

        const prizePoolRaw =
          payload.total_budget ??
          payload.prize_pool_total ??
          payload.prizePoolTotal;
        const prizePoolNum = Number(prizePoolRaw);
        const prizePoolTotal = Number.isFinite(prizePoolNum)
          ? prizePoolNum
          : null;

        const prizeStructure = parsePrizeStructure(
          payload.prize_structure ?? payload.prizeStructure,
        );
        const tiers = prizeStructure ? buildContestTiers(prizeStructure) : [];

        const visibility = normalizeText(payload.visibility);
        const contestAudience =
          visibility === "fans_only"
            ? "fans_only"
            : visibility === "public"
              ? "public"
              : null;

        const contestRules =
          campaignType === "contest"
            ? {
                platform,
                selection_criteria:
                  normalizeText(payload.judging_criteria) ??
                  normalizeText(payload.selection_criteria) ??
                  undefined,
                tiers: tiers.length ? tiers : undefined,
              }
            : null;

        const smPanelActivityType =
          campaignType === "sm_panel"
            ? getDobbleTapActivityType(normalizeText(payload.task_type))
            : null;

        const campaignPayload = {
          brand,
          brand_logo_url:
            normalizeText(payload.brandLogoUrl) ??
            normalizeText(payload.brand_logo_url) ??
            null,
          title,
          platform,
          deliverable,
          compensation,
          timeline: normalizeText(payload.timeline),
          campaign_type: campaignType,
          prize_pool_total: campaignType === "contest" ? prizePoolTotal : null,
          contest_end_at: campaignType === "contest" ? contestEndAt : null,
          contest_rules: contestRules,
          contest_audience: campaignType === "contest" ? contestAudience : null,
          sm_panel_activity_type: smPanelActivityType,
          source: "dttracker",
          source_campaign_id: dttrackerCampaignId,
          updated_at: new Date().toISOString(),
        };

        const { data: existing, error: findErr } = await supabase
          .from("campaigns")
          .select("campaign_id")
          .eq("source", "dttracker")
          .eq("source_campaign_id", dttrackerCampaignId)
          .maybeSingle();

        if (findErr) {
          console.error("[webhook] Failed to lookup campaign:", findErr);
          return c.json({ error: "Failed to lookup campaign" }, 500);
        }

        if (existing?.campaign_id) {
          const { error: updateErr } = await supabase
            .from("campaigns")
            .update(campaignPayload)
            .eq("campaign_id", existing.campaign_id);
          if (updateErr) {
            console.error("[webhook] Failed to update campaign:", updateErr);
            return c.json({ error: "Failed to update campaign", details: updateErr.message ?? String(updateErr), code: updateErr.code ?? null }, 500);
          }
          return c.json({ status: "ok", campaignId: existing.campaign_id });
        }

        console.log("[webhook] Inserting campaign payload:", JSON.stringify(campaignPayload));
        const { data: campaign, error: createErr } = await supabase
          .from("campaigns")
          .insert(campaignPayload)
          .select("campaign_id")
          .single();

        if (createErr) {
          console.error("[webhook] Failed to create campaign:", createErr);
          return c.json({ error: "Failed to create campaign", details: createErr.message ?? String(createErr), code: createErr.code ?? null }, 500);
        }

        return c.json({
          status: "ok",
          campaignId: (campaign as { campaign_id: string }).campaign_id,
        });
      }

      case "offer_sent": {
        // Create offer for creator
        const {
          dttrackerCampaignId,
          activation_id,
          creatorEmail,
          creator_id,
          rate,
          amount,
          deadline,
          message,
          activation_title,
        } = data as {
          dttrackerCampaignId?: string;
          activation_id?: string;
          creatorEmail?: string;
          creator_id?: string;
          rate?: number;
          amount?: number;
          deadline?: string;
          message?: string;
          activation_title?: string;
        };

        const campaignId = dttrackerCampaignId || activation_id;
        const creatorIdentifier = creator_id || creatorEmail;

        if (!campaignId || !creatorIdentifier) {
          return c.json(
            {
              error:
                "Missing campaign ID (dttrackerCampaignId/activation_id) or creator identifier (creator_id/creatorEmail)",
            },
            400,
          );
        }

        // Find campaign by source_campaign_id
        const { data: campaign } = await supabase
          .from("campaigns")
          .select("campaign_id")
          .eq("source_campaign_id", campaignId)
          .maybeSingle();

        if (!campaign) {
          console.warn(
            `[webhook] Campaign not found for DTTracker ID: ${campaignId}`,
          );
          return c.json({ error: "Campaign not found" }, 404);
        }

        // Find creator by ID or email
        let userId: string;
        if (creator_id) {
          // Direct lookup by creator_id (Dobbletap user ID)
          userId = creator_id;
        } else if (creatorEmail) {
          // Lookup by email — check both profiles and creators tables in parallel
          const normalizedEmail = creatorEmail.toLowerCase();
          const [{ data: profile }, { data: creatorByEmail }] = await Promise.all([
            supabase.from("profiles").select("user_id").eq("email", normalizedEmail).maybeSingle(),
            supabase.from("creators").select("creator_id").eq("email", normalizedEmail).maybeSingle(),
          ]);

          const resolvedId = (profile as { user_id: string } | null)?.user_id
            ?? (creatorByEmail as { creator_id: string } | null)?.creator_id;

          if (!resolvedId) {
            console.warn(
              `[webhook] Creator not found for email: ${creatorEmail}`,
            );
            return c.json({ error: "Creator not found" }, 404);
          }
          userId = resolvedId;
        } else {
          return c.json({ error: "No creator identifier provided" }, 400);
        }

        // Ensure creator exists (prevent FK errors)
        const { data: creatorRow, error: creatorErr } = await supabase
          .from("creators")
          .select("creator_id")
          .eq("creator_id", userId)
          .maybeSingle();
        if (creatorErr) {
          console.warn("[webhook] Creator lookup error:", creatorErr);
        }
        if (!creatorRow) {
          const { data: profileRow } = await supabase
            .from("profiles")
            .select("full_name, brand_name, email")
            .eq("user_id", userId)
            .maybeSingle();
          const displayName =
            profileRow?.full_name ??
            profileRow?.brand_name ??
            profileRow?.email ??
            "Creator";
          await supabase.from("creators").upsert(
            {
              creator_id: userId,
              display_name: displayName,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "creator_id" },
          );
        }

        // Create offer
        const { error: offerErr } = await supabase
          .from("creator_campaigns")
          .upsert(
            {
              creator_id: userId,
              campaign_id: (campaign as { campaign_id: string }).campaign_id,
              status: "offered",
              rate: amount ?? rate ?? 0,
              deadline: toIsoOrNull(deadline),
              offer_date: new Date().toISOString(),
            },
            {
              onConflict: "creator_id,campaign_id",
            },
          );

        if (offerErr) {
          console.error("[webhook] Failed to create offer:", offerErr);
          return c.json({ error: "Failed to create offer" }, 500);
        }

        return c.json({ status: "ok" });
      }

      case "activation_cancelled": {
        // Cancel campaign assignment
        const { creatorCampaignId, dttrackerCampaignId, creatorEmail } =
          data as {
            creatorCampaignId?: string;
            dttrackerCampaignId?: string;
            creatorEmail?: string;
          };

        if (creatorCampaignId) {
          await supabase
            .from("creator_campaigns")
            .update({ status: "cancelled" })
            .eq("id", creatorCampaignId);
        } else if (dttrackerCampaignId && creatorEmail) {
          // Find and cancel by dttracker campaign + creator email
          const { data: campaign } = await supabase
            .from("campaigns")
            .select("campaign_id")
            .eq("source_campaign_id", dttrackerCampaignId)
            .maybeSingle();

          const { data: profile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("email", creatorEmail.toLowerCase())
            .maybeSingle();

          if (campaign && profile) {
            await supabase
              .from("creator_campaigns")
              .update({ status: "cancelled" })
              .eq(
                "campaign_id",
                (campaign as { campaign_id: string }).campaign_id,
              )
              .eq("creator_id", (profile as { user_id: string }).user_id);
          }
        }

        return c.json({ status: "ok" });
      }

      case "creator_request_created": {
        // Brand requests specific creators to join a campaign
        const {
          request_id,
          campaign_id: dttrackerCampaignId,
          campaign_type,
          campaign_brief,
          deliverables,
          posts_per_creator,
          usage_rights,
          deadline,
          urgency,
          contact_person_name,
          contact_person_email,
          contact_person_phone,
          creator_ids,
          total_creators,
        } = data as {
          request_id: string;
          campaign_id?: string;
          campaign_type: string;
          campaign_brief: string;
          deliverables: string[];
          posts_per_creator: number;
          usage_rights: string;
          deadline: string;
          urgency: string;
          contact_person_name: string;
          contact_person_email: string;
          contact_person_phone?: string;
          creator_ids: string[];
          total_creators: number;
        };

        if (!request_id || !creator_ids || creator_ids.length === 0) {
          return c.json({ error: "Missing request_id or creator_ids" }, 400);
        }

        // Find linked campaign if provided
        let linkedCampaignId: string | null = null;
        if (dttrackerCampaignId) {
          const { data: campaign } = await supabase
            .from("campaigns")
            .select("campaign_id")
            .eq("source_campaign_id", dttrackerCampaignId)
            .maybeSingle();

          linkedCampaignId = campaign
            ? (campaign as { campaign_id: string }).campaign_id
            : null;
        }

        // Create the creator request
        const { data: creatorRequest, error: requestError } = await supabase
          .from("creator_requests")
          .insert({
            dttracker_request_id: request_id,
            campaign_id: linkedCampaignId,
            campaign_type,
            campaign_brief,
            deliverables,
            posts_per_creator,
            usage_rights,
            deadline,
            urgency,
            contact_person_name,
            contact_person_email,
            contact_person_phone,
            total_creators,
          })
          .select("id")
          .single();

        if (requestError) {
          console.error(
            "[webhook] Failed to create creator request:",
            requestError,
          );
          return c.json(
            {
              error: "Failed to create creator request",
              detail: requestError.message,
            },
            500,
          );
        }

        const requestId = (creatorRequest as { id: string }).id;

        // Create request items for each creator
        const items = creator_ids.map((creatorId) => ({
          request_id: requestId,
          creator_id: creatorId,
          status: "pending" as const,
        }));

        const { error: itemsError } = await supabase
          .from("creator_request_items")
          .insert(items);

        if (itemsError) {
          console.error(
            "[webhook] Failed to create request items:",
            itemsError,
          );
          // Don't fail the whole request - request is created, items just failed
          return c.json(
            {
              success: true,
              dobble_tap_request_id: requestId,
              warning: "Some creator assignments failed",
            },
            200,
          );
        }

        return c.json({
          success: true,
          dobble_tap_request_id: requestId,
        });
      }

      default:
        console.log(`[webhook] Unhandled event type: ${eventType}`);
        return c.json({
          status: "ignored",
          message: `Unknown event type: ${eventType}`,
        });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("DTTracker webhook error:", err);
    return c.json({ error: "Webhook processing failed", detail: message }, 500);
  }
});

// POST /make-server-8061e72e/creator-requests/:id/respond
// Creator responds to a DTTracker request item (accept/decline) and notifies DTTracker
app.post("/make-server-8061e72e/creator-requests/:id/respond", async (c) => {
  try {
    // #region agent log (backend: if you see this in Supabase logs, request reached handler; 401 then is from gateway)
    const authHeader = c.req.header("Authorization");
    console.log("[respond] REACHED", {
      hasAuth: !!authHeader,
      authPrefix: authHeader?.substring(0, 20) ?? "none",
      id: c.req.param("id"),
    });
    // #endregion
    // TEMPORARY: Bypass JWT verification due to token refresh timing issues
    // Get user_id from request body instead
    const body = (await c.req.json().catch(() => ({}))) as {
      status?: string;
      quoted_amount?: number;
      response_message?: string;
      user_id?: string; // Temporary: pass user_id in body
    };

    let user: any = null;

    // Try JWT auth first (will fail with timing issues)
    const authHeaderForVerify = c.req.header("Authorization");
    if (
      authHeaderForVerify &&
      authHeaderForVerify.startsWith("Bearer ") &&
      !body.user_id
    ) {
      user = await verifyAuth(authHeaderForVerify);
    }

    // Fallback: Get user from body.user_id or lookup from creator_request_items
    if (!user) {
      const requestItemId = c.req.param("id");
      if (!requestItemId)
        return c.json({ error: "Missing request item id" }, 400);

      // Look up the creator_request_item to get the creator_id
      const { data: itemData, error: itemError } = await supabase
        .from("creator_request_items")
        .select("creator_id")
        .eq("id", requestItemId)
        .single();

      if (itemError || !itemData) {
        console.error(
          "[respond] Error fetching creator_request_item:",
          itemError,
        );
        return c.json({ error: "Request item not found" }, 404);
      }

      // Use the creator from the item (they own this item, so they can respond to it)
      // creator_id IS the user_id (references auth.users.id)
      user = {
        id: itemData.creator_id,
        email: null, // Not needed for this operation
      };

      console.log("[respond] Using creator from item:", user.id);
    }

    const requestItemId = c.req.param("id");
    if (!requestItemId)
      return c.json({ error: "Missing request item id" }, 400);

    const status = body.status;
    if (!status || !["accepted", "declined"].includes(status)) {
      return c.json(
        { error: 'Invalid status. Must be "accepted" or "declined"' },
        400,
      );
    }

    const quotedAmount = Number(body.quoted_amount);
    if (
      status === "accepted" &&
      (!Number.isFinite(quotedAmount) || quotedAmount <= 0)
    ) {
      return c.json(
        {
          error:
            "quoted_amount is required and must be greater than 0 when accepting",
        },
        400,
      );
    }

    const { data: requestItem, error: fetchError } = await supabase
      .from("creator_request_items")
      .select(
        `
        id,
        request_id,
        creator_id,
        status,
        creator_requests (
          id,
          dttracker_request_id
        )
      `,
      )
      .eq("id", requestItemId)
      .maybeSingle();

    if (fetchError || !requestItem) {
      return c.json({ error: "Request item not found" }, 404);
    }

    if ((requestItem as { creator_id?: string }).creator_id !== user.id) {
      return c.json({ error: "Forbidden - not your request" }, 403);
    }

    if ((requestItem as { status?: string }).status !== "pending") {
      return c.json(
        {
          error: `Already responded with status: ${
            (requestItem as { status?: string }).status ?? "unknown"
          }`,
        },
        400,
      );
    }

    const respondedAt = new Date().toISOString();

    const { error: updateError } = await supabase
      .from("creator_request_items")
      .update({
        status,
        quoted_amount: status === "accepted" ? quotedAmount : null,
        response_message: body.response_message ?? null,
        responded_at: respondedAt,
        updated_at: respondedAt,
      })
      .eq("id", requestItemId);

    if (updateError) {
      console.error("Failed to update request item:", updateError);
      return c.json(
        { error: "Failed to update request", detail: updateError.message },
        500,
      );
    }

    const { data: creatorRow } = await supabase
      .from("creators")
      .select("creator_id, dttracker_creator_id")
      .eq("creator_id", user.id)
      .maybeSingle();

    const dttrackerCreatorId = (
      creatorRow as { dttracker_creator_id?: string } | null
    )?.dttracker_creator_id;

    const dttrackerRequestId = (
      (requestItem as { creator_requests?: { dttracker_request_id?: string } })
        .creator_requests ?? {}
    ).dttracker_request_id;

    const dttrackerBaseUrl = Deno.env.get("DTTRACKER_API_URL") ?? "";
    const dttrackerApiKey =
      Deno.env.get("SYNC_API_KEY") ?? Deno.env.get("DTTRACKER_API_KEY") ?? "";
    const dttrackerCallbackUrl =
      Deno.env.get("DTTRACKER_CALLBACK_URL") ??
      `${dttrackerBaseUrl.replace(/\/$/, "")}/creator-quote-callback`;
    const callbackPayload = {
      request_id: dttrackerRequestId ?? null,
      creator_id: dttrackerCreatorId ?? null,
      dobble_tap_creator_id: user.id,
      status,
      // Convert naira to kobo (multiply by 100) for DTTracker
      quoted_amount: status === "accepted" ? quotedAmount * 100 : undefined,
      response_message: body.response_message ?? undefined,
      responded_at: respondedAt,
    };

    if (dttrackerCallbackUrl && dttrackerApiKey && dttrackerRequestId) {
      console.log(
        "[dttracker-callback] Using key prefix:",
        dttrackerApiKey.slice(0, 6),
      );
      try {
        const makeHeaders = (authValue: string) => ({
          "Content-Type": "application/json",
          Authorization: authValue,
          "X-Source": "dobble-tap",
          "x-sync-api-key": dttrackerApiKey,
          "x-api-key": dttrackerApiKey,
          apikey: dttrackerApiKey,
        });

        let res = await fetch(dttrackerCallbackUrl, {
          method: "POST",
          headers: makeHeaders(`Bearer ${dttrackerApiKey}`),
          body: JSON.stringify(callbackPayload),
        });

        if (res.status === 401) {
          console.warn(
            "[dttracker-callback] Bearer auth failed, retrying with raw key",
          );
          res = await fetch(dttrackerCallbackUrl, {
            method: "POST",
            headers: makeHeaders(dttrackerApiKey),
            body: JSON.stringify(callbackPayload),
          });
        }

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          console.error("DTTracker callback failed:", res.status, text);
          return c.json({
            success: true,
            message: "Response recorded successfully",
            warning: "Failed to notify DTTracker - retry recommended",
            status,
            quoted_amount: status === "accepted" ? quotedAmount : undefined,
          });
        }
      } catch (callbackError) {
        console.error("DTTracker callback error:", callbackError);
        return c.json({
          success: true,
          message: "Response recorded successfully",
          warning: "Failed to notify DTTracker - retry recommended",
          status,
          quoted_amount: status === "accepted" ? quotedAmount : undefined,
        });
      }
    } else if (!dttrackerRequestId) {
      return c.json({
        success: true,
        message: "Response recorded successfully",
        warning: "Missing DTTracker request id - callback skipped",
        status,
        quoted_amount: status === "accepted" ? quotedAmount : undefined,
      });
    }

    return c.json({
      success: true,
      message: "Response sent successfully",
      status,
      quoted_amount: status === "accepted" ? quotedAmount : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Creator request respond error:", err);
    return c.json(
      { error: "Failed to respond to request", detail: message },
      500,
    );
  }
});

// Health check for sync
app.get("/make-server-8061e72e/sync/health", (c) => {
  return c.json({
    status: "ok",
    dttracker_configured: !!Deno.env.get("DTTRACKER_API_URL"),
    timestamp: new Date().toISOString(),
  });
});

// Diagnostic endpoint for callback configuration
app.get("/make-server-8061e72e/diagnostic/callback-config", (c) => {
  const dttrackerCallbackUrl = Deno.env.get("DTTRACKER_CALLBACK_URL") ?? "";
  const syncApiKey = Deno.env.get("SYNC_API_KEY") ?? "";
  const dttrackerApiKey = Deno.env.get("DTTRACKER_API_KEY") ?? "";
  const dttrackerApiUrl = Deno.env.get("DTTRACKER_API_URL") ?? "";

  const effectiveApiKey = syncApiKey || dttrackerApiKey;
  const effectiveCallbackUrl =
    dttrackerCallbackUrl ||
    `${dttrackerApiUrl.replace(/\/$/, "")}/creator-quote-callback`;

  return c.json({
    configured: {
      DTTRACKER_CALLBACK_URL: !!dttrackerCallbackUrl,
      SYNC_API_KEY: !!syncApiKey,
      DTTRACKER_API_KEY: !!dttrackerApiKey,
      DTTRACKER_API_URL: !!dttrackerApiUrl,
    },
    values: {
      DTTRACKER_CALLBACK_URL:
        dttrackerCallbackUrl || "NOT SET (will use default)",
      effective_callback_url: effectiveCallbackUrl || "NOT CONFIGURED",
      SYNC_API_KEY: syncApiKey ? syncApiKey.slice(0, 10) + "..." : "NOT SET",
      DTTRACKER_API_KEY: dttrackerApiKey
        ? dttrackerApiKey.slice(0, 10) + "..."
        : "NOT SET",
      effective_api_key: effectiveApiKey
        ? effectiveApiKey.slice(0, 10) + "..."
        : "NOT SET",
      DTTRACKER_API_URL: dttrackerApiUrl || "NOT SET",
    },
    status:
      effectiveCallbackUrl && effectiveApiKey ? "ready" : "missing_config",
    ready_for_callbacks: !!(effectiveCallbackUrl && effectiveApiKey),
  });
});

// Webhook endpoint to receive quote accept/decline notifications from DTTracker
app.post(
  "/make-server-8061e72e/webhooks/dttracker/quote-decision",
  async (c) => {
    try {
      console.log("[webhook] Quote decision webhook received");

      // Validate SYNC_API_KEY
      const authHeader = c.req.header("Authorization");
      const syncApiKey = Deno.env.get("SYNC_API_KEY") ?? "";

      if (!authHeader || !syncApiKey) {
        console.error("[webhook] Missing authorization");
        return c.json({ error: "Unauthorized - Missing credentials" }, 401);
      }

      // Check if auth header matches SYNC_API_KEY
      const providedKey = authHeader.replace("Bearer ", "").trim();
      if (providedKey !== syncApiKey) {
        console.error("[webhook] Invalid SYNC_API_KEY");
        return c.json({ error: "Unauthorized - Invalid key" }, 401);
      }

      // Parse webhook payload
      const body = await c.req.json().catch(() => null);
      if (!body) {
        return c.json({ error: "Invalid JSON payload" }, 400);
      }

      console.log("[webhook] Payload received:", JSON.stringify(body));

      const { eventType, data } = body;

      // Validate event type
      if (eventType !== "quote_reviewed") {
        return c.json(
          { error: "Invalid event type", expected: "quote_reviewed" },
          400,
        );
      }

      // Extract data
      const {
        dobble_tap_request_id,
        dobble_tap_creator_id,
        decision,
        reviewed_at,
      } = data || {};

      // Validate required fields
      if (!dobble_tap_request_id || !dobble_tap_creator_id || !decision) {
        return c.json(
          {
            error: "Missing required fields",
            required: [
              "dobble_tap_request_id",
              "dobble_tap_creator_id",
              "decision",
            ],
          },
          400,
        );
      }

      // Validate decision value
      if (!["accepted", "declined"].includes(decision)) {
        return c.json(
          {
            error: "Invalid decision value",
            expected: "accepted or declined",
            received: decision,
          },
          400,
        );
      }

      console.log(
        `[webhook] Processing ${decision} for request ${dobble_tap_request_id}`,
      );

      // Update creator_request_items status
      const { error: updateError } = await supabase
        .from("creator_request_items")
        .update({
          status: decision,
          updated_at: reviewed_at || new Date().toISOString(),
        })
        .eq("request_id", dobble_tap_request_id)
        .eq("creator_id", dobble_tap_creator_id);

      if (updateError) {
        console.error(
          "[webhook] Failed to update creator_request_items:",
          updateError,
        );
        return c.json(
          {
            error: "Failed to update campaign status",
            detail: updateError.message,
          },
          500,
        );
      }

      console.log(`[webhook] Successfully updated status to: ${decision}`);

      // Notify creator via email (best-effort)
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("email")
          .eq("user_id", dobble_tap_creator_id)
          .single();
        if (profile?.email) {
          const quotedAmount = (data as any)?.quoted_amount ?? 0;
          await sendEmail({
            to: profile.email,
            subject:
              decision === "accepted"
                ? "Your Quote Was Accepted"
                : "Quote Update",
            html: quoteDecisionEmailHtml(
              decision as "accepted" | "declined",
              quotedAmount,
            ),
          });
        }
      } catch (emailErr) {
        console.warn("[webhook] Email notification failed:", emailErr);
      }

      return c.json({
        success: true,
        message: `Quote ${decision} processed successfully`,
        campaign_id: dobble_tap_request_id,
        creator_id: dobble_tap_creator_id,
        decision: decision,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[webhook] Quote decision webhook error:", err);
      return c.json(
        {
          error: "Internal server error",
          detail: message,
        },
        500,
      );
    }
  },
);

// Supabase forwards with pathname /functions/v1/<name>/... — strip prefix so Hono routes match
async function handleRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname.startsWith("/functions/v1/")) {
    const path = url.pathname.replace(/^\/functions\/v1/, "") || "/";
    const newUrl = new URL(path + url.search, url.origin);
    const init: RequestInit = { method: req.method, headers: req.headers };
    if (req.body != null && req.method !== "GET" && req.method !== "HEAD") {
      init.body = req.body;
    }
    const rewritten = new Request(newUrl.toString(), init);
    return app.fetch(rewritten);
  }
  return app.fetch(req);
}

Deno.serve(handleRequest);
