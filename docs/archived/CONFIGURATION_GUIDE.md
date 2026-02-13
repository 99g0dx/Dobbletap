# Platform Configuration Guide

Complete step-by-step guide to configure your platform for production deployment.

## ⏱️ Estimated Time: 20-30 minutes

---

## Prerequisites

- [ ] Supabase project created
- [ ] Supabase CLI installed (`npm install -g supabase`)
- [ ] GitHub repository (if using GitHub Actions for cron)
- [ ] Admin access to your platform

---

## Step 1: Configure Supabase Edge Function Secrets (10 minutes)

### 1.1 Link to Your Supabase Project

```bash
cd "/Users/apple/Downloads/Design Mobile Creator Flow (2)"
supabase link --project-ref YOUR_PROJECT_REF
```

**Find your project ref**: Supabase Dashboard → Project Settings → General → Reference ID

### 1.2 Set Required Secrets

```bash
# Generate a secure cron secret
CRON_SECRET=$(openssl rand -hex 32)
echo "Generated CRON_SECRET: $CRON_SECRET"
echo "SAVE THIS - You'll need it for GitHub Actions setup"

# Set required secrets
supabase secrets set CRON_SECRET="$CRON_SECRET"
supabase secrets set SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
```

**Find your service role key**: Supabase Dashboard → Project Settings → API → `service_role` secret key

### 1.3 Set Optional Platform API Secrets

**For TikTok API** (optional - uses mock data if not configured):
```bash
supabase secrets set TIKTOK_API_KEY="your_tiktok_access_token"
supabase secrets set TIKTOK_CLIENT_KEY="your_client_key"
supabase secrets set TIKTOK_CLIENT_SECRET="your_client_secret"
```

**For Instagram API** (optional):
```bash
supabase secrets set INSTAGRAM_ACCESS_TOKEN="your_long_lived_token"
```

**For YouTube API** (optional):
```bash
supabase secrets set YOUTUBE_API_KEY="your_youtube_data_api_key"
```

**For DTTracker Integration** (if you use DTTracker):
```bash
supabase secrets set DTTRACKER_API_URL="https://your-dttracker-url.com"
supabase secrets set DTTRACKER_API_KEY="your_dttracker_api_key"
```

### 1.4 Set Admin Email (Optional)

```bash
supabase secrets set ADMIN_EMAIL="your-admin@example.com"
```

### 1.5 Verify Secrets Are Set

```bash
supabase secrets list
```

You should see all the secrets you just set listed (values will be hidden).

---

## Step 2: Deploy Edge Functions (2 minutes)

```bash
# Deploy the main Edge Function
supabase functions deploy make-server-8061e72e

# Verify deployment
supabase functions list
```

You should see `make-server-8061e72e` in the list with status "ACTIVE".

---

## Step 3: Set Up Sync Queue Cron (10-15 minutes)

Choose **ONE** of the following options:

### Option A: GitHub Actions (Recommended - Easiest)

**Step 3A.1**: Create workflow file

```bash
mkdir -p .github/workflows
```

Create `.github/workflows/sync-queue.yml`:

```yaml
name: Process Sync Queue

on:
  schedule:
    # Run every 5 minutes
    - cron: '*/5 * * * *'
  workflow_dispatch: # Allow manual triggers

jobs:
  process-sync-queue:
    runs-on: ubuntu-latest
    steps:
      - name: Process DTTracker Sync Queue
        run: |
          RESPONSE=$(curl -X POST \
            -H "Content-Type: application/json" \
            -H "x-cron-secret: ${{ secrets.CRON_SECRET }}" \
            -w "\nHTTP_STATUS:%{http_code}" \
            "${{ secrets.SUPABASE_URL }}/functions/v1/make-server-8061e72e/sync/process-queue")

          HTTP_STATUS=$(echo "$RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
          BODY=$(echo "$RESPONSE" | sed '/HTTP_STATUS/d')

          echo "Response: $BODY"
          echo "HTTP Status: $HTTP_STATUS"

          if [ "$HTTP_STATUS" -ne 200 ]; then
            echo "Error: Sync queue processing failed with status $HTTP_STATUS"
            exit 1
          fi

      - name: Log result
        run: echo "Sync queue processed successfully at $(date)"
```

**Step 3A.2**: Add GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions → New repository secret

Add these secrets:
- `CRON_SECRET`: The value you generated in Step 1.2 (the one you saved)
- `SUPABASE_URL`: `https://YOUR_PROJECT_REF.supabase.co`

**Step 3A.3**: Commit and push

```bash
git add .github/workflows/sync-queue.yml
git commit -m "Add sync queue cron job"
git push
```

**Step 3A.4**: Test the workflow

Go to GitHub → Actions → Process Sync Queue → Run workflow

Check the logs to verify it works.

### Option B: Supabase pg_cron (Requires Pro Plan)

**Step 3B.1**: Enable pg_cron extension

Supabase Dashboard → Database → Extensions → Enable `pg_cron`

**Step 3B.2**: Run this SQL in Supabase SQL Editor

```sql
-- Create function to call Edge Function
CREATE OR REPLACE FUNCTION process_sync_queue_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  supabase_url text := current_setting('app.settings', true)::json->>'supabase_url';
  service_key text := current_setting('app.settings', true)::json->>'service_role_key';
  response text;
BEGIN
  -- Call the Edge Function
  SELECT content::text INTO response
  FROM http((
    'POST',
    supabase_url || '/functions/v1/make-server-8061e72e/sync/process-queue',
    ARRAY[
      http_header('Authorization', 'Bearer ' || service_key),
      http_header('Content-Type', 'application/json')
    ],
    'application/json',
    '{}'
  )::http_request);

  RAISE NOTICE 'Sync queue processed: %', response;
END;
$$;

-- Schedule it to run every 5 minutes
SELECT cron.schedule(
  'process-sync-queue',
  '*/5 * * * *',
  'SELECT process_sync_queue_cron();'
);

-- Verify it's scheduled
SELECT * FROM cron.job;
```

**Step 3B.3**: Store settings in app.settings

```sql
-- First, create the settings if they don't exist
DO $$
BEGIN
  PERFORM set_config('app.settings', jsonb_build_object(
    'supabase_url', 'https://YOUR_PROJECT_REF.supabase.co',
    'service_role_key', 'YOUR_SERVICE_ROLE_KEY'
  )::text, false);
END $$;
```

Replace `YOUR_PROJECT_REF` and `YOUR_SERVICE_ROLE_KEY` with your actual values.

### Option C: External Cron Service (e.g., cron-job.org)

**Step 3C.1**: Sign up at https://cron-job.org

**Step 3C.2**: Create a new cron job with these settings:
- **URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
- **Schedule**: Every 5 minutes
- **Method**: POST
- **Headers**:
  - `Content-Type: application/json`
  - `x-cron-secret: YOUR_CRON_SECRET` (the one you generated)

**Step 3C.3**: Enable the cron job and test it

---

## Step 4: Configure Platform Settings (5 minutes)

### 4.1 Access Admin Panel

1. Open your platform in browser
2. Navigate to `/admin/settings`
3. Log in with your admin account

### 4.2 Set Platform Settings

**Navigate to**: Admin → Settings → Platform Settings tab

Configure these values:
- **Platform Fee Percentage**: `15` (or your desired percentage)
- **Minimum Withdrawal Amount**: `5000` (NGN) (or your desired minimum)
- **Auto-Approval Threshold**: `80` (or `0` to disable auto-approval)

Click **Save Changes**

### 4.3 Test API Credentials (Optional)

**Navigate to**: Admin → Settings → API Credentials tab

For each configured API (TikTok, Instagram, YouTube, DTTracker):
1. Click **Test** button
2. Verify you see "API credentials are valid" message
3. If test fails, review the error message and check your credentials

---

## Step 5: Verify Configuration (3 minutes)

### 5.1 Check Edge Function Logs

```bash
supabase functions logs make-server-8061e72e --follow
```

Look for any errors or warnings.

### 5.2 Test Sync Queue Manually

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: YOUR_CRON_SECRET" \
  "https://YOUR_PROJECT_REF.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue"
```

Expected response:
```json
{"processed":0,"failed":0,"skipped":0}
```

### 5.3 Check Queue Status

```bash
# Get your admin JWT from Supabase Dashboard → Authentication → Users → Your user → Copy JWT

curl -H "Authorization: Bearer YOUR_ADMIN_JWT" \
  "https://YOUR_PROJECT_REF.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status"
```

Expected response:
```json
{
  "pending": 0,
  "processing": 0,
  "completed": 0,
  "failed": 0,
  "oldest_pending": null,
  "newest_pending": null
}
```

### 5.4 Test Admin Dashboard

1. Navigate to `/admin`
2. Verify all tabs load correctly:
   - ✅ Overview
   - ✅ Contest Review
   - ✅ SM Panel Review
   - ✅ Creator Requests
3. Navigate to `/admin/settings`
4. Verify all three tabs load:
   - ✅ Platform Settings
   - ✅ API Credentials
   - ✅ Security

---

## Step 6: Initialize Platform Data (Optional)

### 6.1 Create First Admin User

If you haven't already, create an admin user:

```sql
-- Run in Supabase SQL Editor
UPDATE profiles
SET role = 'admin'
WHERE email = 'your-admin@example.com';
```

### 6.2 Verify Database Tables

```sql
-- Check that all tables exist
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see tables like:
- campaigns
- contest_entries
- contest_entry_verification_results
- creator_campaigns
- creator_requests
- creator_request_items
- dobble_tap_sync_queue
- platform_settings
- profiles
- referrals
- wallet_ledger
- withdrawal_requests
- And more...

---

## Troubleshooting

### Issue: "Unauthorized" when calling Edge Functions

**Solution**:
1. Verify `CRON_SECRET` is set correctly in Supabase
2. Verify you're using the same secret in your cron job
3. Check Edge Function logs for error details

### Issue: API test fails

**Solution**:
1. Verify the API credentials are set in Supabase secrets
2. Check the error message for details
3. Review API_CREDENTIALS_SETUP.md for credential setup instructions
4. Some APIs may have quotas or rate limits

### Issue: Cron job not running

**Solution**:
- **GitHub Actions**: Check Actions tab for errors
- **pg_cron**: Query `SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;`
- **External service**: Check the service's logs/dashboard

### Issue: Settings not saving

**Solution**:
1. Check browser console for errors
2. Verify you're logged in as admin
3. Check Edge Function logs
4. Verify `/admin/settings/platform` endpoint is working

---

## Security Checklist

After configuration, verify these security measures:

- [ ] `CRON_SECRET` is strong (32+ characters random string)
- [ ] Service role key is never exposed in client-side code
- [ ] Admin users are properly set in database
- [ ] RLS policies are enabled on all tables
- [ ] Edge Function secrets are set in Supabase (not in code)
- [ ] GitHub secrets are used for Actions (not hardcoded)
- [ ] API keys have minimum required permissions
- [ ] CORS is configured properly for your domain

---

## Configuration Complete! 🎉

Your platform is now fully configured and ready for use.

### Next Steps:

1. **Test the full workflow**:
   - Create a test campaign in DTTracker
   - Have a test creator accept it
   - Submit a contest entry or SM panel proof
   - Review it in admin panel
   - Verify sync to DTTracker works

2. **Monitor for first 24 hours**:
   - Check Edge Function logs periodically
   - Monitor sync queue for failures
   - Review API usage (if using paid APIs)

3. **Set up alerts** (optional):
   - Configure email alerts for failed syncs
   - Set up monitoring for API quota usage
   - Create alerts for high withdrawal request volume

---

## Quick Reference

### Important URLs

- **Admin Dashboard**: `https://your-domain.com/admin`
- **Settings**: `https://your-domain.com/admin/settings`
- **Creator App**: `https://your-domain.com/app`

### Important Commands

```bash
# View Edge Function logs
supabase functions logs make-server-8061e72e --follow

# List secrets
supabase secrets list

# Deploy Edge Functions
supabase functions deploy make-server-8061e72e

# Test sync queue
curl -X POST -H "x-cron-secret: SECRET" \
  https://YOUR_PROJECT_REF.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

### Support Resources

- **API Setup Guide**: [API_CREDENTIALS_SETUP.md](API_CREDENTIALS_SETUP.md)
- **Sync Queue Guide**: [SYNC_QUEUE_CRON_SETUP.md](SYNC_QUEUE_CRON_SETUP.md)
- **Supabase Docs**: https://supabase.com/docs
- **GitHub Actions Docs**: https://docs.github.com/en/actions

---

**Need Help?** Review the troubleshooting section above or check the detailed guides in the repository.
