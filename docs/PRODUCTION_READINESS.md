# Production Readiness Checklist

Single-page guide to get the platform fully operational.

---

## 1. Environment Variables

### Frontend (.env)
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbG...
```

### Edge Function Secrets
Set via `supabase secrets set KEY=value`:

| Secret | Required | Description |
|--------|----------|-------------|
| `SUPABASE_URL` | Yes | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Service role key (never expose to frontend) |
| `ADMIN_EMAIL` | Yes | Email of the admin user |
| `FRONTEND_URL` | Yes | Your deployed frontend URL |
| `PAYSTACK_SECRET_KEY` | Yes* | Paystack secret for withdrawals (*skip if using manual payouts) |
| `RESEND_API_KEY` | Recommended | For email notifications (offers, quote decisions) |
| `EMAIL_FROM` | Optional | Sender address (default: noreply@yourdomain.com) |
| `CRON_SECRET` | Yes | Shared secret for cron job authentication |
| `APIFY_API_TOKEN` | Optional | For post scraping via Apify |
| `TIKTOK_API_KEY` | Optional | Real TikTok metrics (falls back to mock) |
| `INSTAGRAM_ACCESS_TOKEN` | Optional | Real Instagram metrics (falls back to mock) |
| `YOUTUBE_API_KEY` | Optional | Real YouTube metrics (falls back to mock) |
| `DTTRACKER_API_URL` | If using DTTracker | DTTracker API base URL |
| `DTTRACKER_API_KEY` | If using DTTracker | DTTracker API authentication key |
| `DTTRACKER_CALLBACK_URL` | If using DTTracker | Webhook callback URL for quote decisions |
| `DTTRACKER_WEBHOOK_SECRET` | If using DTTracker | Signature verification secret |

---

## 2. Database Migrations

Run all migrations in order via Supabase SQL Editor or `supabase db push`:

- [ ] Core tables (profiles, creators, wallets, campaigns, etc.)
- [ ] `kv_store_8061e72e` — Key-value store for Edge Functions
- [ ] `proofs` storage bucket — For screenshot/proof uploads
- [ ] Platform settings table
- [ ] All other migrations in `supabase/migrations/`

Key migrations to verify:
```
20260228000001_kv_store.sql          — kv_store_8061e72e table
20260228000002_proofs_bucket.sql     — proofs storage bucket + policies
20260224000001_platform_settings.sql — platform_settings table
```

---

## 3. Deploy Edge Functions

```bash
supabase functions deploy make-server-8061e72e
```

Verify deployment:
```bash
curl https://xxxx.supabase.co/functions/v1/make-server-8061e72e/health
```

---

## 4. Configure Payments (Paystack)

- [ ] Set `PAYSTACK_SECRET_KEY` in Edge Function secrets
- [ ] In Paystack dashboard, set webhook URL to:
  ```
  https://xxxx.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook
  ```
- [ ] For testing: use Paystack test keys (`sk_test_xxx`)
- [ ] For production: switch to live keys (`sk_live_xxx`)

Alternative: Set withdrawal mode to "manual" in Admin Settings to skip Paystack.

---

## 5. Configure Email (Resend)

- [ ] Create account at [resend.com](https://resend.com)
- [ ] Verify your sending domain
- [ ] Set `RESEND_API_KEY` in Edge Function secrets
- [ ] Optionally set `EMAIL_FROM` (default: noreply@yourdomain.com)

Without Resend configured, the platform works but creators won't receive email notifications for offers or quote decisions.

---

## 6. Set Up Cron Jobs

### Option A: GitHub Actions (recommended)
1. Add repository secrets: `CRON_SECRET`, `SUPABASE_PROJECT_REF`
2. Enable the workflows in `.github/workflows/`:
   - `process-scrape-jobs.yml` — Post metrics scraping
   - (sync-queue workflow if present)

### Option B: Supabase pg_cron (Pro plan)
```sql
SELECT cron.schedule('process-scrape-jobs', '*/10 * * * *',
  $$SELECT net.http_post(
    url := 'https://xxxx.supabase.co/functions/v1/make-server-8061e72e/api/internal/cron/process-scrape-jobs',
    headers := '{"Authorization": "Bearer YOUR_CRON_SECRET"}'::jsonb
  )$$
);
```

### Option C: External cron service
Use cron-job.org, EasyCron, or similar to hit:
- `POST .../api/internal/cron/process-scrape-jobs` (every 10 min)
- `POST .../api/internal/cron/sync-queue` (every 5 min)
- `POST .../api/internal/cron/verification` (every 15 min)

All require `Authorization: Bearer <CRON_SECRET>` header.

---

## 7. Admin Setup

- [ ] Create your admin user account (sign up in the app)
- [ ] Set `ADMIN_EMAIL` secret to match your admin account email
- [ ] Verify admin dashboard loads at `/admin`

---

## 8. Platform Settings

Via Admin Dashboard → Settings:
- [ ] Platform fee percentage (default: 10%)
- [ ] Minimum withdrawal amount (default: 1000 NGN)
- [ ] Auto-approval threshold (default: 5000 NGN)

---

## 9. Optional: Platform API Keys

For real post verification (instead of mock data):

| Platform | How to get key | Docs |
|----------|---------------|------|
| TikTok | Apply for Research API access | [TikTok for Developers](https://developers.tiktok.com) |
| Instagram | Create Facebook App, get long-lived token | [Graph API](https://developers.facebook.com/docs/instagram-api) |
| YouTube | Google Cloud Console → Enable YouTube Data API v3 | [YouTube API](https://developers.google.com/youtube/v3) |

Without API keys, verification and scraping fall back to mock data (random metrics).

---

## 10. Smoke Test Checklist

- [ ] Admin dashboard loads at `/admin`
- [ ] Admin Settings → Test API shows correct status for each platform
- [ ] Create a test campaign (via DTTracker or database)
- [ ] Send an offer → creator receives email (if Resend configured)
- [ ] Creator accepts offer → campaign status updates
- [ ] Creator submits proof → file uploads to `proofs` bucket
- [ ] Withdrawal request → Paystack processes (or manual approval)
- [ ] Cron jobs run → scrape jobs process, sync queue retries

---

## Quick Reference

| Item | URL/Command |
|------|-------------|
| Edge Function base | `https://xxxx.supabase.co/functions/v1/make-server-8061e72e` |
| Health check | `GET .../health` |
| Admin API test | `GET .../admin/test-api/:apiType` |
| Deploy | `supabase functions deploy make-server-8061e72e` |
| Set secrets | `supabase secrets set KEY=value` |
| View logs | `supabase functions logs make-server-8061e72e` |
