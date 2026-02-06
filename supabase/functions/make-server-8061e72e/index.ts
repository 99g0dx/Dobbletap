import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as kv from "./kv_store.ts";
import { getProvider, detectPlatform } from "./scrape-providers.ts";

const app = new Hono();

app.use("*", cors());
app.use("*", logger(console.log));

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

const ADMIN_EMAIL = (
  Deno.env.get("ADMIN_EMAIL") ?? "solomonidrissu@gmail.com"
).toLowerCase();
const ADMIN_BAN_DURATION = Deno.env.get("ADMIN_BAN_DURATION") ?? "876000h";
const ADMIN_USER_FETCH_LIMIT = 200;

function isAdminUser(user: { email?: string } | null) {
  if (!user?.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL;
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
  status: "active" | "banned"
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
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}

async function requireAdmin(c: {
  req: { header: (name: string) => string | null };
}) {
  const user = await verifyAuth(c.req.header("Authorization"));
  if (!user || !isAdminUser(user)) return null;
  return user;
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
  signatureHeader: string | null
): Promise<boolean> {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
  if (!secret || !signatureHeader) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody)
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

// GET /make-server-8061e72e/brand-wallet — balance for agency/brand (send-offer gating)
app.get("/make-server-8061e72e/brand-wallet", async (c) => {
  try {
    const user = await verifyAuth(c.req.header("Authorization"));
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const { data: walletId, error: rpcErr } = await supabase.rpc(
      "get_or_create_brand_wallet",
      {
        p_user_id: user.id,
      }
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
        "ledger_id,type,amount,currency,status,reference,note,created_at,completed_at,creator_campaign_id"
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
          400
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
  }
);

// POST /make-server-8061e72e/payments/withdraw/initiate
// Body may include test: true for demo withdrawal (skips Paystack, marks completed immediately).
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
    };
    const {
      amount,
      currency = "NGN",
      note,
      bank_account_id,
      test: isTest,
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
        ?.available_balance ?? 0
    );
    if (amount > availableBalance)
      return c.json({ error: "Insufficient balance" }, 400);
    const { data: bank, error: bankErr } = await supabase
      .from("bank_accounts")
      .select(
        "id,bank_name,bank_code,account_number,account_name,recipient_code,currency,verified"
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
        400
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
      0
    );
    const avgEngagement =
      totalViews > 0 ? (totalEngagement / totalViews) * 100 : 0;

    const totalSpent = (brandLedgerRes.data ?? []).reduce(
      (s: number, r: { amount?: number }) =>
        s + Math.abs(Number(r.amount) || 0),
      0
    );
    const totalWithdrawals = (walletLedgerRes.data ?? []).reduce(
      (s: number, r: { amount?: number }) =>
        s + Math.abs(Number(r.amount) || 0),
      0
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

// Admin controls
app.get("/make-server-8061e72e/admin/users", async (c) => {
  try {
    const adminUser = await requireAdmin(c);
    if (!adminUser) return c.json({ error: "Unauthorized" }, 401);
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "user_id,full_name,brand_name,email,account_type,status,force_logout_version,created_at,updated_at"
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
  }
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
        `email.ilike.${pattern},full_name.ilike.${pattern},brand_name.ilike.${pattern}`
      )
      .limit(limit * 2);
    const userIds = [
      ...new Set(
        (profileRows ?? []).map((r: { user_id: string }) => r.user_id)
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
          (handleRows ?? []).map((r: { creator_id: string }) => r.creator_id)
        ),
      ];
      if (creatorIds.length === 0) return c.json({ creators: [] });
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
          r: any
        ) => {
          acc[r.user_id] = r;
          return acc;
        },
        {}
      );
      const { data: socialRows } = await supabase
        .from("creator_social_accounts")
        .select("creator_id, platform, handle")
        .in("creator_id", creatorIds)
        .in("platform", ["instagram", "tiktok", "youtube"]);
      const socialsByCreator = (socialRows ?? []).reduce(
        (
          acc: Record<string, { platform: string; handle: string }[]>,
          s: any
        ) => {
          const id = s.creator_id;
          if (!acc[id]) acc[id] = [];
          acc[id].push({ platform: s.platform, handle: s.handle });
          return acc;
        },
        {}
      );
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
          };
        })
        .filter(Boolean)
        .slice(0, limit);
      return c.json({ creators });
    }
    const { data: creatorRows } = await supabase
      .from("creators")
      .select("creator_id, display_name")
      .in("creator_id", userIds);
    const displayByUser = (creatorRows ?? []).reduce(
      (acc: Record<string, string>, r: any) => {
        acc[r.creator_id] = r.display_name ?? "";
        return acc;
      },
      {}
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
      {}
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
            (x: { platform: string }) => x.platform === platformFilter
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
        };
      })
      .filter(Boolean)
      .slice(0, limit);
    return c.json({ creators: creatorsList });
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
        await supabase
          .from("wallet_ledger")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
          })
          .eq("reference", withdrawalRef)
          .eq("type", "withdrawal")
          .eq("status", "pending");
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
            400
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
          { p_user_id: userId }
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
          (walletRow as { balance_ngn?: number } | null)?.balance_ngn ?? 0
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
      await supabase
        .from("wallet_ledger")
        .update({ status: "failed", completed_at: new Date().toISOString() })
        .eq("reference", reference)
        .eq("type", "withdrawal")
        .eq("status", "pending");
      console.log(
        `Withdrawal ${(existing as { id?: string }).id} failed: ${reason}`
      );
    }
    return c.json({ status: "webhook processed" });
  } catch (err) {
    console.error("Webhook processing error:", err);
    return c.json({ error: "Webhook processing failed" }, 500);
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
          400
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
          Date.now() + 30 * 24 * 60 * 60 * 1000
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
  }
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
      (a, b) => (b.versionNumber ?? 0) - (a.versionNumber ?? 0)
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
  c.json({ status: "ok", timestamp: new Date().toISOString() })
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
        400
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
        400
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
    const { error: updateError } = await supabase
      .from("creator_campaigns")
      .update({
        proof_type: "manual",
        proof_asset_url: screenshot_url,
        scrape_status: "success",
        post_verified_at: new Date().toISOString(),
        status: "posted",
      })
      .eq("id", id)
      .eq("scrape_status", "needs_manual_proof");
    if (updateError) return c.json({ error: "Failed to save proof" }, 500);
    return c.json({
      success: true,
      message: "Manual proof submitted successfully",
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
          : c.req.header("x-internal-secret") ?? "";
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
                status: "posted",
              })
              .eq("id", creatorCampaignId);
            await supabase
              .from("post_scrape_jobs")
              .update({ status: "success" })
              .eq("job_id", jobId);
            const { data: rpcData } = await supabase.rpc(
              "complete_campaign_earning_internal",
              { p_creator_campaign_id: creatorCampaignId }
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
                Date.now() + backoffMinutes * 60 * 1000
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
  }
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
