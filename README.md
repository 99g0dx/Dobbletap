# Design Mobile Creator Flow

This is a code bundle for Design Mobile Creator Flow. The original project is available at https://www.figma.com/design/qtj7NlQxj7SSlTL5E0NDrU/Design-Mobile-Creator-Flow.

## Running the code

Run `npm i` to install the dependencies.

Run `npm run dev` to start the development server.

## Production MVP setup (Supabase + Paystack)

### Environment variables

- Copy `.env.example` to `.env` and fill:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

### Database migrations

- **CLI (recommended):** Migrations live in **`supabase/migrations/`** at project root (timestamp names, e.g. `20260124000000_core_mvp_foundation.sql`). Run `supabase link --project-ref <ref>` then `supabase db push`. The CLI reads **only** `supabase/migrations/`, not `src/supabase/migrations/`.
- **Dashboard:** SQL Editor → run each `.sql` in **`supabase/migrations/`** (or `src/supabase/migrations/`) **in filename order**.
- **`20260124000000_core_mvp_foundation`** runs first (creates `profiles`, `creators`, `wallets`, etc.).
- **`20260124000004_wallet_and_managed_creators`** creates `bank_accounts` and `withdrawal_requests`.
- **`20260124000005`** / **`20260124000006`** add Paystack transfers and referrals.
- **`20260124000007_referral_commission`** adds 2% referral commission (see below).
- **`20260124000008_referral_per_referral_earnings`** adds `referrals.earned_from_referred` and updates the trigger so Profile → Referral history shows "+X" per referral.
- **`20260124000009_ensure_referral_code`** backfills missing `referral_code` and adds `ensure_referral_code()` RPC; the app calls it when a profile has no code so one is always generated.
- **`20260124000010_campaigns_created_by_and_rls`** adds `campaigns.created_by`, RLS for campaign create/update and offer insert, and `send_offer_to_email` RPC (see **Campaigns → DB** below).
- **`20260124000011_seed_demo_campaigns`** adds `seed_demo_campaigns()` RPC. Seeds **demo offers** only (no campaign creation). Requires user has a `creators` row; inserts 3 `creator_campaigns` for platform-owned demo campaigns. Use **Load demo offers** in Creator → Campaigns (offers tab, empty) to run it.
- **`20260124000012_platform_demos_and_managed_creator_id`** adds 3 platform-owned demo campaigns (`created_by` NULL), `managed_creators.creator_id` (nullable FK to `creators`), and RLS so agencies can SELECT `creator_campaigns` for managed creators. Run 012 (after 011) so **Load demo offers** has platform campaigns to use.
- **`20260124000013_agency_review_and_post_token`** adds RLS for agencies to UPDATE `creator_campaigns` (approve/request revision) and `get_or_create_post_submit_token(p_creator_campaign_id)` RPC for the Post step.
- **`20260124000014_complete_campaign_earning_for_posted`** adds `complete_campaign_earning_for_posted(p_creator_campaign_id)` RPC. When a campaign is `posted` or `posted_verified`, the creator can call it to create a **completed** `campaign_earning` ledger entry (crediting wallet) and set status to `paid`. Idempotent. Triggers referral commission.
- **`20260206000001_brand_wallets`** adds `brand_wallets` and `brand_wallet_ledger` (balance for agency/brand), RLS, and `get_or_create_brand_wallet(p_user_id)` RPC. **`20260206000002_send_offer_balance_check`** gates `send_offer_to_email` on brand wallet balance (insufficient balance returns error). **`20260206000003_complete_campaign_earning_internal`** adds `complete_campaign_earning_internal(p_creator_campaign_id)` for Edge function (scrape → pay); no auth check.
- **`20260124000015_creator_profile_module`** adds **Creator Profile** module: `creator_profiles`, `creator_social_accounts`, `creator_packages` tables; RLS (own CRUD, others read when `status = 'live'`); triggers. Run before using Profile → Creator Profile (Details | Social Media | Packages) and Publish.
- **`20260124000016_creator_packages_smm`** SMM-style Packages tab: truncates `creator_packages`; maps `creator_social_accounts.follower_range` to pricing tiers (`0–5k` … `100k+`); replaces package schema with `activity_type`, `price_base_ngn`, `price_converted`, `currency`, `is_price_fixed`. Run after 015. Creators re-add packages.

**To run migrations 015 and 016 (Creator Profile + SMM packages):**  
Paste **`supabase/migrations/RUN_015_016.sql`** into Supabase Dashboard → SQL Editor → New query → **Run**. Runs 015 then 016 in order.

**To run migrations `20260124000010`–`012`:**

1. **SQL Editor (easiest):** [Supabase Dashboard](https://supabase.com/dashboard) → your project → **SQL Editor** → New query. Paste the contents of **`supabase/migrations/RUN_010_011_012.sql`** and click **Run**. This runs 010, 011, and 012 in order.
2. **Or run each file separately:** Paste `20260124000010_campaigns_created_by_and_rls.sql`, then `20260124000011_seed_demo_campaigns.sql`, then `20260124000012_platform_demos_and_managed_creator_id.sql` (in that order).
3. **CLI:** `supabase login`, `supabase link --project-ref <ref>`, then `supabase db push` (applies all pending migrations).

### Campaign types

All amounts are in **NGN (Nigerian Naira)** unless noted.

1. **Request** — Invite-only campaigns where brands, artists, or agencies send offers to specific creators (Reels, TikTok, YouTube, or story posts). Creators **Accept** or **Decline**; fixed rate (NGN) per creator.
2. **SM Panel** — Microtask campaigns (Likes, Shares, Comments, etc.). Creators participate and get paid per task; pricing is tier-based from creator packages (NGN).
3. **Contest** — Open campaigns (e.g. dance video, makeup transition). Anyone can submit an entry; the campaign manager reviews and selects entries. Winners are ranked; payouts are tier-based from a **prize pool (NGN)**. Hashtags are **not** mandatory.

**Contest pricing (Naira):** Artist funds a prize pool (e.g. **₦1,500,000**). Platform fee (e.g. **20%**) is deducted (**₦300,000**); the remainder (**₦1,200,000**) goes to creators. Prize tiers define how much each rank wins (e.g. 1st ₦300,000, 2nd ₦225,000, 3rd ₦180,000, 4th–5th ₦120,000 each, 6th–10th ₦60,000 each). After the contest ends, the campaign manager runs payouts via **`complete_contest_payout(campaign_id)`** RPC.

**Migrations for campaign types and contests:** Run **`20260128000001_campaign_types_and_contest.sql`** (adds `campaign_type`, `prize_pool_total`, `contest_end_at`, `contest_rules`, `sm_panel_activity_type`), **`20260128000002_contest_entries.sql`** (creates `contest_entries` table and RLS), and **`20260128000003_complete_contest_payout.sql`** (adds `submit_contest_entry` and `complete_contest_payout` RPCs).

### Campaigns → DB (create / edit / send offer)

- **Creator view:** Campaigns list and detail load from `creator_campaigns` + `campaigns`. List shows type badges (Request, SM Panel, Contest). For **Request**, **Accept** / **Decline** and the usual Upload → Review → Post → Payment flow. For **Contest**, detail shows contest rules and **Submit entry** (post URL); status (pending_review / selected / rejected) and rank after review. For **SM Panel**, detail shows task type and compensation from package tier.
- **Agency view:** Agency → **Campaigns** has tabs **Creator requests** and **My campaigns**. **My campaigns** lists campaigns created by the agency (Request, SM Panel, Contest). **Create Campaign** opens a modal with type selector (Request / SM Panel / Contest); for Contest, prize pool (₦), platform fee %, end date, rules (hashtags optional), and prize tiers. For **Contest** campaigns, **Manage entries** opens the contest entries manager: list entries, **Select** / **Reject**, set **Rank** and engagement; after contest end, **Run payouts** calls `complete_contest_payout(campaign_id)`. **Creator requests** shows `creator_campaigns` (offers, status) for managed creators, with type badge. `send_offer_to_email` RPC is used to send offers for Request (and optionally SM Panel) campaigns.

### Storage

- Create a Storage bucket named `proofs`.
- Configure bucket policies to allow authenticated uploads (or switch to signed URLs if you want the bucket private).

### Edge Functions

The deployable Edge Function lives in **`supabase/functions/make-server-8061e72e/`**. The app uses a single function; routes include **GET** `.../banks`, **GET** `.../brand-wallet`, **POST** `.../wallet/fund`, **POST** `.../referrals/apply`, **POST** `.../payments/creator-earning/complete`, **POST** `.../payments/withdraw/initiate`, **POST** `.../payments/paystack/webhook`, **POST** `.../api/public/post/submit`, **GET** `.../api/public/post/status`, **POST** `.../api/public/post/manual-proof`, **POST** `.../api/internal/process-scrape-jobs`, etc.

**The function will not show up in the Supabase Dashboard** until you deploy it via the CLI. To deploy:

1. **Install Supabase CLI** (if needed): [Supabase CLI](https://supabase.com/docs/guides/cli).
2. **Log in:** `supabase login`
3. **Link the project:** `supabase link --project-ref <your-project-ref>` (e.g. `qetwrowpllnkucyxoojp`). Use the ref from [Dashboard](https://supabase.com/dashboard) → Project Settings → General.
4. **Deploy the function:**
   ```bash
   supabase functions deploy make-server-8061e72e --no-verify-jwt
   ```
5. **Set secrets** (Dashboard → Project → Edge Functions → `make-server-8061e72e` → Secrets, or via CLI):
   - `SUPABASE_URL` — your project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — from Project Settings → API
   - `PAYSTACK_SECRET_KEY`
   - `FRONTEND_URL` (optional)
   - `ADMIN_EMAIL` — email of the admin account (for admin routes; default fallback in code if unset)
   - `ADMIN_BAN_DURATION` — ban duration for Supabase Auth when banning (e.g. `876000h`; optional)
   - `CRON_SECRET` — (optional) secret for `POST .../api/internal/process-scrape-jobs`; if set, callers must send `Authorization: Bearer <CRON_SECRET>` or `x-internal-secret: <CRON_SECRET>`

After deploy, the function appears under **Edge Functions** in the Dashboard. Use the same steps to **redeploy** when you change `supabase/functions/make-server-8061e72e/` (e.g. after adding routes).

### Admin controls

Schema-level guards add **profiles.status** (`active` / `banned`) and **profiles.force_logout_version**. Only the configured admin (by `ADMIN_EMAIL`) can use admin endpoints.

- **Migrations:** Run **`20260205000000_admin_profiles_controls.sql`**, **`20260205000001_admin_send_offer.sql`**, and **`20260207000001_admin_send_offer_bulk.sql`** (adds `admin_send_offer_to_emails` for bulk send). Apply in filename order (e.g. `supabase db push` or SQL Editor).
- **Edge function:** Admin routes use the same function; set **ADMIN_EMAIL** (and optionally **ADMIN_BAN_DURATION**) in Edge Function secrets. Routes:
  - **GET** `.../admin/users` — list users (profiles with status, force_logout_version).
  - **POST** `.../admin/users/:userId/ban` — set status to `banned`, update Auth ban, bump `force_logout_version`.
  - **POST** `.../admin/users/:userId/unban` — set status to `active`, clear Auth ban, bump `force_logout_version`.
  - **POST** `.../admin/users/:userId/force-logout` — bump `force_logout_version` (clients sign out on next poll).
  - **DELETE** `.../admin/users/:userId` — delete user via Supabase Admin API.
  - **POST** `.../admin/send-offer` — body `{ campaignId, creatorEmail, rate, deadline? }`; calls `admin_send_offer_to_email` RPC to send an offer to a creator by email without being the campaign owner.
  - **GET** `.../admin/creators/search?q=...&platform=...&limit=30` — search creators by email, name, or platform handle (Instagram, TikTok, YouTube); returns list with platforms.
  - **POST** `.../admin/send-offer-bulk` — body `{ campaignId, creators: [{ email }], rate, deadline? }`; calls `admin_send_offer_to_emails` RPC to send the same campaign offer to many creators.
- **Dashboard:** Admin dashboard (`/admin`) keeps its own user/campaign data, exposes Ban / Unban / Force logout / Delete per user, and a **Send campaign** section: select a campaign (Instagram, TikTok, or YouTube), **search** creators by email or name (min 2 chars) or **import CSV** (columns `email` required, `name` optional), add creators to a list, set rate and deadline, then **Send offers** in bulk.
- **App:** The main app loads `status` and `force_logout_version` from profiles, keeps a `forceLogoutVersionRef`, and polls every 15s; it signs the user out when the version increments or when `status` is `banned`.

**Next steps:** Run the admin migrations, redeploy the Edge function, set `ADMIN_EMAIL` (and optionally `ADMIN_BAN_DURATION`), then log in as that admin and use the dashboard to test ban/unban, force logout, and send offer.

### Referral join flow

- **`/join/:code`** — Invite page. User visits `/join/ABC123`, code is stored in `sessionStorage`. "Sign up" → `/?signup=1`, "Log in" → `/`. After signup, the app calls **POST** `/referrals/apply` with the stored code to set `referred_by` and create a `referrals` row. Ensure your host serves `index.html` for `/join/*` (SPA fallback).

### Referral commission (2% for 6 months)

- Referrers earn **2% of every payment** (campaign_earning) that **referred creators** receive, for **6 months** from referral activation.
- When a `campaign_earning` row is **completed** (INSERT with `status = 'completed'` or UPDATE `pending` → `completed`), a DB trigger:
  - Finds the creator’s referrer (`referred_by`), checks the 6‑month window, computes 2%, inserts a `referral_commission` ledger entry into the referrer’s wallet, updates `profiles.referral_earnings`, and updates `referrals.earned_from_referred` for that (referrer, referred) pair so Profile → Referral history shows “+X” per referral.
- Commission is part of the referrer’s **wallet balance** and can be withdrawn via the normal withdrawal flow.
- **POST** `.../payments/creator-earning/complete` — Body: `{ "creator_campaign_id": "..." }` or `{ "ledger_id": "..." }`. Marks the corresponding pending `campaign_earning` as completed (auth required). Call when escrow releases or agency marks creator as paid. Triggers the referral commission.

### Payment completion (demo)

- **"Mark as posted (demo)"** in the Post step updates the campaign to `posted_verified`, then calls **`complete_campaign_earning_for_posted(creator_campaign_id)`** RPC. The RPC creates a **completed** `campaign_earning` ledger entry (wallet balance increases), sets the campaign to `paid`, and the referral commission trigger runs if the creator was referred. Run migration **`20260124000014_complete_campaign_earning_for_posted`** before using this flow.

### Production readiness

- **Data load:** App fetch (profile, campaigns, wallet, etc.) is wrapped in try/catch. On failure, a **"Couldn’t load data"** message and **Try again** button are shown; retry bumps `refreshSeq` and refetches.
- **Loading:** While loading, a skeleton (loading state) is shown in the main content area; campaign detail stays visible during refetch.
- **Withdraw:** The withdraw modal awaits the Edge Function call, shows **Processing…** during the request, and displays API errors inline. The modal closes only on success; on failure the user can fix (e.g. amount, bank) and retry.

### Test withdrawal (no Paystack)

- In **Wallet → Withdraw**, enable **"Test withdrawal (no real transfer, marks completed immediately)"**. Submit uses **`test: true`** in the request body.
- The Edge Function **skips** Paystack (no transfer recipient, no transfer). It creates `withdrawal_requests` and `wallet_ledger`, then immediately marks both **completed**. Balance decreases, transaction appears as cleared.
- Use this to run the full withdrawal UX (modal → amount → submit → success → refresh) without Paystack keys or real transfers. Ensure you have a **bank account** in Profile and **available balance** (e.g. from **Mark as posted (demo)**).

### Paystack webhook

- Configure your Paystack webhook to point to:
  - `https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook`
- Ensure the Edge Function has `PAYSTACK_SECRET_KEY` set so webhook signature verification succeeds.

### Production deployment

See **[PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)** for a full pre-launch checklist (env, migrations, Edge Function deploy, security, payments, and post-launch checks).

## Quick Setup

For a quick start, see **[QUICK_START.md](QUICK_START.md)**.

For detailed setup instructions, see **[SETUP_GUIDE.md](SETUP_GUIDE.md)**.

For implementation tracking, see **[IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md)**.

## Setup Scripts

Helper scripts are available in the `scripts/` directory:

- `setup-migrations.sh` - Run database migrations
- `deploy-edge-function.sh` - Deploy edge function
- `verify-setup.sh` - Verify setup is correct

See individual scripts for usage instructions.

## Configuration Guides

Configuration guides are available in the `scripts/` directory:

- `edge-function-secrets-template.md` - Edge function secrets guide
- `configure-paystack.md` - Paystack setup guide
- `configure-apify.md` - Apify setup guide
- `setup-cron-job.md` - Sync queue cron setup

## Testing Guides

Testing guides are available in the `scripts/` directory:

- `test-admin-dashboard.md` - Admin dashboard testing
- `test-creator-workflow.md` - Creator workflow testing
- `test-email-verification.md` - Email verification testing
