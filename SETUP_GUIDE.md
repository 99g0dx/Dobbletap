# Dobble Tap Setup Guide

This guide walks you through setting up Dobble Tap for production.

## Prerequisites

1. **Supabase Account**: Sign up at [supabase.com](https://supabase.com)
2. **Supabase CLI**: Install from [supabase.com/docs/guides/cli](https://supabase.com/docs/guides/cli)
3. **Paystack Account**: For payment processing (test or live keys)
4. **Apify Account** (optional): For post scraping (TikTok/Instagram)
5. **DTTracker** (optional): For campaign management integration

## Quick Start

### 1. Clone and Install

```bash
# Install dependencies
npm install

# Make scripts executable (Unix/Mac)
chmod +x scripts/*.sh
```

### 2. Verify Setup

```bash
./scripts/verify-setup.sh
```

This checks that all required files and directories are in place.

### 3. Run Database Migrations

**Option A: Using the script (recommended)**

```bash
./scripts/setup-migrations.sh
```

**Option B: Using Supabase CLI manually**

```bash
# Login to Supabase
supabase login

# Link your project
supabase link --project-ref <your-project-ref>

# Push all migrations
supabase db push
```

**Option C: Using Supabase Dashboard**

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Go to SQL Editor
4. Run each migration file from `supabase/migrations/` in filename order

### 4. Create Storage Bucket

1. Go to Supabase Dashboard → Storage
2. Click "New bucket"
3. Name it `proofs`
4. Set policies:
   - **Public**: No (private bucket)
   - **File size limit**: Set as needed
   - **Allowed MIME types**: Leave empty or restrict as needed
5. Go to Policies tab
6. Add policy for authenticated uploads:
   ```sql
   CREATE POLICY "Authenticated users can upload proofs"
   ON storage.objects FOR INSERT
   TO authenticated
   WITH CHECK (bucket_id = 'proofs');
   ```

### 5. Deploy Edge Function

**Option A: Using the script**

```bash
./scripts/deploy-edge-function.sh
```

**Option B: Manual deployment**

```bash
supabase functions deploy make-server-8061e72e --no-verify-jwt
```

### 6. Configure Edge Function Secrets

Go to Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets

**Required secrets:**

- `SUPABASE_URL` - Your Supabase project URL (e.g., `https://xxxxx.supabase.co`)
- `SUPABASE_SERVICE_ROLE_KEY` - From Project Settings → API → service_role key
- `PAYSTACK_SECRET_KEY` - Your Paystack secret key

**Recommended secrets:**

- `ADMIN_EMAIL` - Admin account email (defaults to `solomonidrissu@gmail.com` if not set)
- `FRONTEND_URL` - Your production app URL (e.g., `https://yourdomain.com`)
- `ADMIN_BAN_DURATION` - Ban duration for Auth (e.g., `876000h`)
- `CRON_SECRET` - Secret for cron job endpoints (generate a random string)
- `APIFY_API_TOKEN` - Apify API token for post scraping

**DTTracker secrets (set when ready):**

- `DTTRACKER_API_URL` - DTTracker API base URL
- `DTTRACKER_API_KEY` - API key for outbound sync
- `DTTRACKER_WEBHOOK_SECRET` - Secret for verifying inbound webhooks

### 7. Configure Frontend Environment

Create `.env` file (or set in your hosting platform):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

**For production (Vercel/Netlify/etc.):**

Set these as environment variables in your hosting platform's dashboard.

### 8. Configure Paystack Webhook

1. Go to [Paystack Dashboard](https://dashboard.paystack.com)
2. Navigate to Settings → Webhooks
3. Add webhook URL:
   ```
   https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook
   ```
4. Replace `<your-project-ref>` with your actual Supabase project reference
5. Select events: `transfer.success`, `transfer.failed`, `transfer.reversed`

### 9. Set Up Sync Queue Cron (Optional but Recommended)

The sync queue processes failed DTTracker syncs. Set up a cron job to call:

```
POST https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

**Headers:**

```
Authorization: Bearer <CRON_SECRET>
```

**Options:**

- **Supabase Cron**: Use Supabase's pg_cron extension (requires database access)
- **External Service**: Use a service like [cron-job.org](https://cron-job.org) or [EasyCron](https://www.easycron.com)
- **GitHub Actions**: Set up a scheduled workflow
- **Manual**: Call the endpoint manually when needed

**Recommended frequency:** Every 5-10 minutes

### 10. Configure DTTracker Integration (When Ready)

1. Set DTTracker secrets in edge function (see step 6)
2. Configure DTTracker to send webhooks to:
   ```
   https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker
   ```
3. Test webhook delivery

## Verification Checklist

After setup, verify:

- [ ] All migrations applied successfully
- [ ] `proofs` storage bucket exists with correct policies
- [ ] Edge function deployed and visible in Dashboard
- [ ] All required secrets set in edge function
- [ ] Frontend environment variables configured
- [ ] Paystack webhook configured and tested
- [ ] Admin dashboard accessible at `/admin`
- [ ] Can sign up and log in
- [ ] Email verification works
- [ ] Can receive offers (via admin or DTTracker)
- [ ] Post scraping works (if Apify token set)

## Testing

### Test Admin Dashboard

1. Log in as admin user (email matching `ADMIN_EMAIL`)
2. Navigate to `/admin`
3. Verify stats load
4. Test user management (ban/unban)
5. Test sending offers

### Test Creator Workflow

1. Sign up as creator
2. Receive offer (via admin dashboard or DTTracker)
3. Accept offer
4. Upload content
5. Submit for review
6. Post URL submission
7. Verify post scraping
8. Complete payment
9. Test withdrawal

### Test Post Scraping

1. Accept a campaign
2. Submit a post URL (TikTok/Instagram/YouTube)
3. Verify scraping status updates
4. If scraping fails, test manual proof upload

## Troubleshooting

### Migrations Fail

- Check Supabase project is linked: `supabase link --project-ref <ref>`
- Verify you're logged in: `supabase login`
- Check migration file order (must be chronological)
- Review error messages in Supabase Dashboard → Logs

### Edge Function Not Deploying

- Verify Supabase CLI is up to date: `supabase update`
- Check you're in the project root directory
- Verify function directory exists: `supabase/functions/make-server-8061e72e/`

### Admin Dashboard Not Working

- Verify admin migrations are run (`20260205000000`, `20260205000001`, `20260207000001`)
- Check `ADMIN_EMAIL` is set in edge function secrets
- Verify logged-in user email matches `ADMIN_EMAIL`
- Check browser console for errors

### Post Scraping Not Working

- Verify `APIFY_API_TOKEN` is set in edge function secrets
- Check Apify account has credits
- Verify post URL is valid (TikTok/Instagram/YouTube)
- Check edge function logs for errors

### DTTracker Sync Not Working

- Verify DTTracker secrets are set (`DTTRACKER_API_URL`, `DTTRACKER_API_KEY`)
- Check sync queue status: `GET /sync/queue-status`
- Review edge function logs for sync errors
- Verify webhook secret matches (`DTTRACKER_WEBHOOK_SECRET`)

## Production Deployment

See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for a comprehensive production readiness checklist.

## Support

For issues or questions:

1. Check [README.md](README.md) for detailed documentation
2. Review edge function logs in Supabase Dashboard
3. Check browser console for frontend errors
4. Verify all environment variables are set correctly
