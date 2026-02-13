# Deployment Checklist

Use this checklist for immediate deployment after code and migrations are in place.

## 1. API credentials

- Follow **[API_CREDENTIALS_SETUP.md](../API_CREDENTIALS_SETUP.md)** at project root.
- Configure real API keys for TikTok, Instagram, YouTube (and DTTracker if used) in Supabase Edge Function secrets or your hosting env.
- The app works without them (mock/fallback); production needs real keys for scraping and verification.

## 2. Sync queue cron (DTTracker retries)

- Follow **[SYNC_QUEUE_CRON_SETUP.md](../SYNC_QUEUE_CRON_SETUP.md)** at project root.
- The repo already includes:
  - **`.github/workflows/sync-queue.yml`** — processes DTTracker sync queue every 5 minutes.
  - **`.github/workflows/process-scrape-jobs.yml`** — processes post scrape jobs every 3 minutes.
- Ensure GitHub Actions are enabled for the repo.

## 3. GitHub secrets (for cron workflows)

Set these in the repo: **Settings → Secrets and variables → Actions**:

| Secret               | Description |
|----------------------|-------------|
| `CRON_SECRET`        | Shared secret for cron endpoints; set the same value in Supabase Edge Function secrets. Callers must send `Authorization: Bearer <CRON_SECRET>` or `x-internal-secret: <CRON_SECRET>` (process-scrape-jobs) or `x-cron-secret: <CRON_SECRET>` (sync-queue, per workflow). |
| `SUPABASE_PROJECT_REF` | Your Supabase project reference (e.g. from Dashboard → Project Settings → General). Used to build the function URL in the workflow. |

Optional: add any Supabase or Edge Function env vars here if the workflows need them.

## 4. Workflows

- **Process Post Scrape Jobs** — `process-scrape-jobs.yml` runs every 3 minutes; you can trigger manually from **Actions → Process Post Scrape Jobs → Run workflow**.
- **Process DTTracker Sync Queue** — `sync-queue.yml` runs every 5 minutes; you can trigger manually from **Actions → Process DTTracker Sync Queue → Run workflow**.

Use manual trigger once to verify endpoints and secrets.

## 5. Platform settings (fees, minimums)

After deploy:

1. Log in as admin and open **Admin → Settings** (bottom nav **Settings** in the admin layout).
2. Configure:
   - **Platform fee %** — used in pricing and payouts.
   - **Min withdrawal amount (NGN)** — enforced in creator Wallet withdraw.
   - **Auto-approval threshold** — if used by your flow.
3. Save. Values are stored in `platform_settings` under the `admin_platform` key and used app-wide (e.g. Withdraw modal min, optional pricing calculator override).

## 6. Supabase Edge Function secrets (reminder)

In addition to `CRON_SECRET`, ensure these are set for **make-server-8061e72e**:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYSTACK_SECRET_KEY` (if using Paystack)
- `ADMIN_EMAIL` (admin account for admin routes)
- Optional: `TIKTOK_API_KEY`, `INSTAGRAM_ACCESS_TOKEN`, `YOUTUBE_API_KEY`, `DTTRACKER_API_URL`, `DTTRACKER_API_KEY` (see API_CREDENTIALS_SETUP.md)

## Quick reference

- API setup: [API_CREDENTIALS_SETUP.md](../API_CREDENTIALS_SETUP.md)
- Sync queue cron: [SYNC_QUEUE_CRON_SETUP.md](../SYNC_QUEUE_CRON_SETUP.md)
- Edge Function deploy: see **README.md** → Production MVP setup → Edge Functions
