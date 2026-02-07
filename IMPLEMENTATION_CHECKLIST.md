# Implementation Checklist

Use this checklist to track your progress through the setup process.

## Phase 1: Database Setup

- [ ] **Run all migrations**

  - [ ] Install Supabase CLI: `npm install -g supabase`
  - [ ] Login: `supabase login`
  - [ ] Link project: `supabase link --project-ref <ref>`
  - [ ] Push migrations: `supabase db push`
  - [ ] OR run migrations manually in SQL Editor (in filename order)

- [ ] **Create storage bucket**
  - [ ] Go to Supabase Dashboard → Storage
  - [ ] Create bucket named `proofs`
  - [ ] Set as private bucket
  - [ ] Run `scripts/create-storage-bucket.sql` in SQL Editor to set policies
  - [ ] Verify policies allow authenticated uploads

## Phase 2: Edge Function Deployment

- [ ] **Deploy edge function**

  - [ ] Run: `./scripts/deploy-edge-function.sh` OR
  - [ ] Run: `supabase functions deploy make-server-8061e72e --no-verify-jwt`
  - [ ] Verify function appears in Dashboard → Edge Functions

- [ ] **Set edge function secrets**
  - [ ] Go to Dashboard → Edge Functions → `make-server-8061e72e` → Secrets
  - [ ] Set `SUPABASE_URL`
  - [ ] Set `SUPABASE_SERVICE_ROLE_KEY`
  - [ ] Set `PAYSTACK_SECRET_KEY`
  - [ ] Set `ADMIN_EMAIL` (optional, defaults to solomonidrissu@gmail.com)
  - [ ] Set `FRONTEND_URL` (optional)
  - [ ] Set `ADMIN_BAN_DURATION` (optional, defaults to 876000h)
  - [ ] Set `CRON_SECRET` (generate random string)
  - [ ] Set `APIFY_API_TOKEN` (for post scraping)
  - [ ] See `scripts/edge-function-secrets-template.md` for details

## Phase 3: Frontend Configuration

- [ ] **Set frontend environment variables**

  - [ ] Create `.env` file from `.env.example`
  - [ ] Set `VITE_SUPABASE_URL`
  - [ ] Set `VITE_SUPABASE_ANON_KEY`
  - [ ] For production: Set these in hosting platform (Vercel/Netlify/etc.)

- [ ] **Verify frontend builds**
  - [ ] Run: `npm run build`
  - [ ] Fix any build errors
  - [ ] Verify build output in `build/` directory

## Phase 4: External Services

- [ ] **Configure Paystack**

  - [ ] Get Paystack secret key (test or live)
  - [ ] Set `PAYSTACK_SECRET_KEY` in edge function secrets
  - [ ] Configure webhook in Paystack Dashboard:
    - URL: `https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook`
    - Events: `transfer.success`, `transfer.failed`, `transfer.reversed`
  - [ ] Test webhook with test transfer

- [ ] **Configure Apify (for post scraping)**
  - [ ] Sign up at [apify.com](https://apify.com)
  - [ ] Get API token from Dashboard → Settings → Integrations
  - [ ] Set `APIFY_API_TOKEN` in edge function secrets
  - [ ] Add credits to Apify account

## Phase 5: DTTracker Integration (When Ready)

- [ ] **Set DTTracker secrets**

  - [ ] Set `DTTRACKER_API_URL`
  - [ ] Set `DTTRACKER_API_KEY`
  - [ ] Set `DTTRACKER_WEBHOOK_SECRET`

- [ ] **Configure DTTracker webhooks**

  - [ ] Configure DTTracker to send webhooks to:
    - `https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker`
  - [ ] Test webhook delivery

- [ ] **Set up sync queue cron**
  - [ ] Choose method (see `scripts/setup-cron-job.md`):
    - [ ] External cron service (cron-job.org, EasyCron)
    - [ ] GitHub Actions (see `.github/workflows/sync-queue.yml`)
    - [ ] Supabase pg_cron (advanced)
    - [ ] Manual (for testing)
  - [ ] Configure to run every 5-10 minutes
  - [ ] Test cron job execution

## Phase 6: Testing

- [ ] **Test admin dashboard**

  - [ ] Log in as admin user (email matching `ADMIN_EMAIL`)
  - [ ] Navigate to `/admin`
  - [ ] Verify stats load correctly
  - [ ] Test user management (ban/unban)
  - [ ] Test sending single offer
  - [ ] Test sending bulk offers
  - [ ] Test creator search

- [ ] **Test creator workflow**

  - [ ] Sign up as new creator
  - [ ] Verify email (check inbox)
  - [ ] Receive offer (via admin dashboard or DTTracker)
  - [ ] Accept offer
  - [ ] Upload content
  - [ ] Submit for review
  - [ ] Post URL submission
  - [ ] Verify post scraping works
  - [ ] Complete payment
  - [ ] Test withdrawal flow

- [ ] **Test email verification**

  - [ ] Sign up new user
  - [ ] Check email for verification link
  - [ ] Click verification link
  - [ ] Verify email status updates in profile
  - [ ] Test "Resend verification email" button

- [ ] **Test post scraping**

  - [ ] Submit TikTok post URL
  - [ ] Submit Instagram post URL
  - [ ] Submit YouTube post URL
  - [ ] Verify scraping status updates
  - [ ] Test manual proof upload if scraping fails

- [ ] **Test edge cases**
  - [ ] Post scraping failure → manual proof
  - [ ] Sync queue retry logic
  - [ ] Admin ban/unban flow
  - [ ] Referral code application
  - [ ] Wallet balance updates
  - [ ] Payment completion triggers

## Phase 7: Production Readiness

- [ ] **Security review**

  - [ ] Verify RLS policies are correct
  - [ ] Confirm service role key only in edge function (not frontend)
  - [ ] Verify admin routes require authentication
  - [ ] Test webhook signature verification
  - [ ] Review CORS configuration

- [ ] **Performance**

  - [ ] Verify database indexes exist
  - [ ] Check edge function error handling
  - [ ] Test frontend loading states
  - [ ] Verify sync queue doesn't block operations

- [ ] **Monitoring**

  - [ ] Set up error monitoring (Sentry, etc.)
  - [ ] Monitor edge function logs
  - [ ] Set up alerts for failed syncs
  - [ ] Monitor sync queue status

- [ ] **Documentation**
  - [ ] Update README.md if needed
  - [ ] Document any custom configurations
  - [ ] Create runbook for common issues

## Phase 8: Deployment

- [ ] **Deploy frontend**

  - [ ] Set environment variables in hosting platform
  - [ ] Deploy to production
  - [ ] Verify production URL works
  - [ ] Test authentication flow

- [ ] **Final verification**
  - [ ] Test complete creator workflow in production
  - [ ] Verify Paystack webhook receives events
  - [ ] Test admin dashboard in production
  - [ ] Monitor for errors in first 24 hours

## Quick Reference

### Important URLs

- **Edge Function Base**: `https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e`
- **Paystack Webhook**: `.../payments/paystack/webhook`
- **DTTracker Webhook**: `.../webhooks/dttracker`
- **Sync Queue Process**: `.../sync/process-queue`
- **Sync Queue Status**: `.../sync/queue-status`
- **Health Check**: `.../sync/health`

### Key Files

- **Migrations**: `supabase/migrations/`
- **Edge Function**: `supabase/functions/make-server-8061e72e/`
- **Setup Scripts**: `scripts/`
- **Documentation**: `SETUP_GUIDE.md`, `PRODUCTION_CHECKLIST.md`

### Support Resources

- Supabase Docs: https://supabase.com/docs
- Supabase CLI: https://supabase.com/docs/guides/cli
- Paystack Docs: https://paystack.com/docs
- Apify Docs: https://docs.apify.com
