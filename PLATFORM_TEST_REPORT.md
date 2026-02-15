# Platform Test Report

**Date:** 2025-02-02  
**Build:** Passed (Vite production build successful)

This report summarizes how the platform connects to DTTracker, how payments work, and where post performance is shown, plus a manual test checklist.

---

## 1. DTTracker integration

### Inbound (DTTracker → Dobble Tap)

- **Webhook:** `POST /make-server-8061e72e/webhooks/dttracker`
  - Verifies signature via `DTTRACKER_WEBHOOK_SECRET`.
  - **Events handled:**
    - `campaign_created` / `activation_created` / `activation_updated`: creates or updates `campaigns` with `source: "dttracker"` and `source_campaign_id` (DTTracker activation ID).
    - `offer_sent`: finds campaign by `source_campaign_id`, finds creator by email or ID, creates `creator_campaigns` row (offer). Creators see these in the app as offers.
  - **Files:** `supabase/functions/make-server-8061e72e/index.ts` (webhook handler), `campaigns` and `creator_campaigns` tables.

- **Creator campaigns list:** App loads `creator_campaigns` with nested `campaigns`; campaigns with `source === "dttracker"` show a “Managed via DTTracker” badge. Contest campaigns from DTTracker are also loaded separately for open contests.

### Outbound (Dobble Tap → DTTracker)

- **Sync utility:** `syncToDTTracker()` in `supabase/functions/_shared/dobble-tap-sync.ts`. Uses `DTTRACKER_API_URL` and `DTTRACKER_API_KEY`. Retries with backoff; failed payloads can be queued in `sync_queue` for retry.

- **Status changes (accept/decline):** When a creator accepts or declines an offer, the app calls:
  - `POST .../sync/status-change` with `creatorCampaignId`, `oldStatus`, `newStatus` (e.g. `accepted` or `cancelled`).
  - **App.tsx:** `handleAcceptOffer` and `handleDeclineOffer` (lines ~1412 and ~1449).

- **Other sync routes used for creator actions:**
  - Content submission (upload): `sync/content-submission`
  - Post URL submitted: `sync/post-submitted`
  - Contest entry submitted: `sync/contest-entry-submitted`
  - Contest entry status: `sync/contest-entry-status`
  - Review decisions (approve/reject): `sync/review-decision`
  - Verification results: sent from internal verification job handler.

- **Campaign detail:** Contest entry submission in `CampaignDetail.tsx` calls `sync/contest-entry-submitted` after submitting an entry.

**To verify DTTracker connection:**

1. Set in Supabase (or env): `DTTRACKER_API_URL`, `DTTRACKER_API_KEY`, `DTTRACKER_WEBHOOK_SECRET`.
2. In DTTracker, send test webhooks: `campaign_created`/`activation_created` then `offer_sent` for a test creator email. Confirm campaign and offer appear in Dobble Tap.
3. In Dobble Tap, accept/decline an offer and confirm DTTracker receives the status (or check Edge function logs for sync success/failure).

---

## 2. Payment structure

- **When payment is created (current behavior):**
  - **After scrape verification (request campaigns):** When the internal scrape/verification job runs and marks a post as verified, the Edge function calls `complete_campaign_earning_internal(creator_campaign_id)`. That creates a **completed** `campaign_earning` ledger entry (credits wallet) and sets the creator_campaign to `paid`. This happens **as soon as** verification succeeds, not after a 24-hour delay.
  - **Demo flow:** “Mark as posted (demo)” in the app calls `complete_campaign_earning_for_posted(creator_campaign_id)` (RPC), which also creates the completed earning immediately.
  - **Contest:** `complete_contest_payout(campaign_id)` is run when the campaign manager runs payouts after the contest ends; prizes are paid per rank.

- **24-hour delay:** The codebase does **not** implement a 24-hour delay before paying. Payments are created when:
  1. Verification completes (scrape success → `posted_verified` → `complete_campaign_earning_internal`), or  
  2. Demo “Mark as posted”, or  
  3. Contest payouts are run.  

  If the product requirement is “creators get paid 24hrs after completing tasks,” that would require a new mechanism (e.g. scheduled job that runs daily and completes earnings for `posted_verified` rows older than 24 hours, or a delay queue).

- **Referral commission:** When a `campaign_earning` is completed, a DB trigger runs referral commission logic (see README and migrations).

**To verify payments:**

1. Use a request campaign: submit post URL → ensure scrape job runs (or use manual proof path) → after verification, check `wallet_ledger` for `campaign_earning` with `status = 'completed'` and wallet balance.
2. Use “Mark as posted (demo)” and confirm wallet balance increases and ledger row is created.
3. For contests, run `complete_contest_payout(campaign_id)` and confirm prize ledger entries.

---

## 3. Post scraping and creator-facing performance

- **Scrape flow:**
  - Creator submits post URL (e.g. in Post Submission or similar). App/Edge updates `creator_campaigns` (e.g. `post_url`, `scrape_status: 'queued'`, `status: 'submitted'`) and creates a row in `post_scrape_jobs` (or equivalent).
  - Internal cron/worker calls `POST .../api/internal/process-scrape-jobs` (and possibly `process-verification-jobs`). Scraper runs (e.g. TikTok/Instagram/YouTube providers), updates `creator_campaigns` with `views`, `likes`, `comments`, `shares`, `metrics_json`, `scrape_status: 'success'`, `status: 'posted_verified'`, and then calls `complete_campaign_earning_internal` for payment.

- **Where creators see performance:**
  - **Campaign list/detail:** Campaign objects include `views`, `likes`, `comments`, `shares` (and `metrics` derived from them). These are loaded in `App.tsx` from `creator_campaigns` (with nested `campaigns`) and passed to components.
  - **Insights:** `Insights` and `InsightsOverview` show aggregates: Total Views, Total Engagements, Avg Views/Post, and per-post stats (campaign, platform, post URL, date, views, likes, etc.). Data comes from the same creator_campaigns + campaigns data (posts with metrics).

**To verify scraping and metrics:**

1. Submit a post URL for a request campaign and trigger the scrape job (cron or manual call to process-scrape-jobs). Confirm `creator_campaigns` gets `views`/`likes`/etc. and `scrape_status: 'success'`.
2. In the app, open Campaigns → a completed campaign and/or Insights → Posts and confirm views/likes/engagement appear.

---

## 4. Manual test checklist

Use this to smoke-test the platform end-to-end.

### Auth and navigation

- [ ] Login / signup works; session persists.
- [ ] App loads without console errors; main nav (Home, Campaigns, Wallet, Insights, Profile) works.
- [ ] Mobile bottom nav and hamburger menu work.

### Campaigns (creator)

- [ ] Campaigns list loads (Offers, Active, Needs Action, Completed).
- [ ] Type filter (All, Request, SM Panel, Contest) and pagination (10 per page) work.
- [ ] Opening a campaign shows detail; “Managed via DTTracker” appears for DTTracker-sourced campaigns.

### DTTracker (if DTTracker is configured)

- [ ] Send a test `activation_created`/`offer_sent` from DTTracker; campaign and offer appear in Dobble Tap.
- [ ] Accept an offer; in Edge logs or DTTracker, confirm `sync/status-change` (or equivalent) is called with `newStatus: accepted`.
- [ ] Decline an offer; confirm status syncs to DTTracker.

### Request campaign flow (upload → review → post → pay)

- [ ] Accept a request offer; upload content (or proof); submit for review.
- [ ] (Agency/admin) Approve or reject with feedback; creator sees status update.
- [ ] Submit post URL; scrape job runs (or manual proof); after verification, campaign moves to completed and wallet shows earning.

### Contest flow

- [ ] Open a contest campaign; submit contest entry (post URL + optional note).
- [ ] Confirm entry appears and, if implemented, sync to DTTracker (`sync/contest-entry-submitted`).

### SM Panel flow

- [ ] Accept SM Panel offer; complete task and upload proof (screenshot).
- [ ] (Admin) Verify; confirm status and any sync to DTTracker.

### Wallet and payments

- [ ] Wallet page shows balance (available, pending, lifetime) and ledger.
- [ ] After a completed campaign (verification or “Mark as posted (demo)”), balance increases and a completed `campaign_earning` appears.
- [ ] Withdraw (test withdrawal if available) completes without errors.

### Post performance (scraping)

- [ ] After a post is scraped, campaign detail or list shows views/likes (or Insights shows the post with metrics).
- [ ] Insights overview shows Total Views, Total Engagements, and per-post list with metrics.

### Admin (if applicable)

- [ ] Admin dashboard loads; Creator Requests and campaign/contest review work.
- [ ] Admin settings: DTTracker API status (e.g. `dttracker_api_configured`) reflects config.

---

## 5. Environment / config summary

- **Supabase:** `VITE_SUPABASE_URL`, Supabase anon key (and service role for Edge).
- **Edge function (DTTracker):** `DTTRACKER_API_URL`, `DTTRACKER_API_KEY`, `DTTRACKER_WEBHOOK_SECRET`.
- **Cron (scrape/verification):** `CRON_SECRET` for `process-scrape-jobs` and `process-verification-jobs` (and any sync queue processor).
- **Paystack (withdrawals):** Configured in Edge for real payouts; test withdrawal uses `test: true` and skips Paystack.

---

## 6. Summary

| Area              | Status in codebase | Notes |
|-------------------|--------------------|--------|
| DTTracker inbound | Implemented        | Webhook creates/updates campaigns and offers. |
| DTTracker outbound| Implemented        | Accept/decline and other actions sync via `syncToDTTracker` and various `/sync/*` routes. |
| Payments          | Implemented        | Completed when verification succeeds (or demo/contest). No 24hr delay in code. |
| Post scraping     | Implemented        | Scrape job updates `creator_campaigns` with views/likes/etc.; payment triggered on success. |
| Creators see metrics | Implemented     | Campaign list/detail and Insights show views, likes, engagement. |

**Recommendation:** Run through the manual checklist above with a real (or staging) Supabase project and, if possible, a test DTTracker instance. If “24hr after completion” is required for payments, add a scheduled job or delay step that completes earnings only for `posted_verified` rows older than 24 hours.
