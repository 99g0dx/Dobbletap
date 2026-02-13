# DTTracker Sync Deployment Guide

This guide walks you through deploying the updated edge function with new DTTracker sync endpoints and setting up the sync queue cron job.

## Prerequisites

- Supabase CLI installed and logged in
- Project linked: `supabase link --project-ref <your-project-ref>`
- DTTracker credentials ready (API URL, API Key, Webhook Secret)
- CRON_SECRET generated (for sync queue processing)

## Step 1: Run Database Migrations

The new sync functionality requires two new migrations:

```bash
# Run migrations
supabase db push
```

Or manually in Supabase Dashboard → SQL Editor:

1. Run `supabase/migrations/20260203000004_contest_entry_sync_trigger.sql`
   - Creates trigger to auto-sync contest entry creation
   
2. Run `supabase/migrations/20260203000005_sync_queue_cron.sql`
   - Creates function for cron job (optional, for pg_cron setup)

## Step 2: Deploy Edge Function

### Option A: Using Deployment Script (Recommended)

```bash
./scripts/deploy-edge-function.sh
```

### Option B: Manual Deployment

```bash
supabase functions deploy make-server-8061e72e --no-verify-jwt
```

### Verify Deployment

Check that the function deployed successfully:

```bash
supabase functions list
```

You should see `make-server-8061e72e` in the list.

## Step 3: Set Edge Function Secrets

Go to **Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets**

### Required Secrets

Set these secrets (if not already set):

```bash
# Core secrets (should already be set)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PAYSTACK_SECRET_KEY=your-paystack-secret-key

# DTTracker secrets (NEW - required for sync)
DTTRACKER_API_URL=https://ucbueapoexnxhttynfzy.supabase.co/functions/v1
DTTRACKER_API_KEY=your-dttracker-api-key
DTTRACKER_WEBHOOK_SECRET=your-webhook-secret

# Sync queue processing (NEW - required for cron)
CRON_SECRET=your-random-secret-string
```

### Using CLI (Alternative)

```bash
# Set DTTracker secrets
supabase secrets set DTTRACKER_API_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1" --project-ref <your-project-ref>
supabase secrets set DTTRACKER_API_KEY="your-api-key" --project-ref <your-project-ref>
supabase secrets set DTTRACKER_WEBHOOK_SECRET="your-webhook-secret" --project-ref <your-project-ref>

# Set CRON_SECRET
supabase secrets set CRON_SECRET="generate-a-random-secret" --project-ref <your-project-ref>
```

**Generate CRON_SECRET:**
```bash
# Generate a random secret
openssl rand -hex 32
```

## Step 4: Verify New Endpoints

Test that the new sync endpoints are accessible:

### Test Contest Entry Submission Sync

```bash
curl -X POST \
  -H "Authorization: Bearer <your-auth-token>" \
  -H "Content-Type: application/json" \
  -d '{"entryId":"test-id","campaignId":"test-campaign","creatorId":"test-creator","postUrl":"https://example.com/post"}' \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/contest-entry-submitted
```

### Test Contest Entry Status Change Sync

```bash
curl -X POST \
  -H "Authorization: Bearer <your-auth-token>" \
  -H "Content-Type: application/json" \
  -d '{"entryId":"test-id","oldStatus":"pending_review","newStatus":"selected"}' \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/contest-entry-status-change
```

### Test Sync Queue Status

```bash
curl -X GET \
  -H "Authorization: Bearer <your-auth-token>" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status
```

## Step 5: Set Up Sync Queue Cron Job

The sync queue processes failed syncs automatically. Choose one of these options:

### Option 1: External Cron Service (Easiest - Recommended)

See `scripts/setup-cron-job.md` for detailed instructions.

**Quick Setup with cron-job.org:**

1. Sign up at [cron-job.org](https://cron-job.org)
2. Create new cron job:
   - **URL**: `https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
   - **Method**: POST
   - **Headers**: `x-cron-secret: <your-CRON_SECRET>`
   - **Schedule**: Every 5-10 minutes (`*/5 * * * *`)
3. Save and activate

### Option 2: GitHub Actions (Free)

Create `.github/workflows/sync-queue.yml`:

```yaml
name: Process Sync Queue

on:
  schedule:
    - cron: "*/5 * * * *" # Every 5 minutes
  workflow_dispatch: # Allow manual trigger

jobs:
  process-queue:
    runs-on: ubuntu-latest
    steps:
      - name: Process Sync Queue
        run: |
          curl -X POST \
            -H "x-cron-secret: ${{ secrets.CRON_SECRET }}" \
            -H "Content-Type: application/json" \
            https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

Set `CRON_SECRET` in GitHub repository secrets (Settings → Secrets → Actions).

### Option 3: Supabase pg_cron (Advanced)

If your Supabase plan supports `pg_cron`:

1. Go to **Supabase Dashboard → Database → Extensions**
2. Enable `pg_cron` extension
3. Go to **SQL Editor** and run:

```sql
-- Schedule sync queue processing every 5 minutes
SELECT cron.schedule(
  'process-sync-queue',
  '*/5 * * * *',  -- Every 5 minutes
  $$
  SELECT net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue',
    headers := jsonb_build_object(
      'x-cron-secret', '<your-CRON_SECRET>',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) AS request_id;
  $$
);
```

## Step 6: Test the Integration

### Test Contest Entry Sync

1. Create a contest campaign in DTTracker
2. Creator submits contest entry in Dobble Tap
3. Check sync queue: `GET /sync/queue-status`
4. Verify entry appears in DTTracker

### Test Status Change Sync

1. Creator accepts/declines offer
2. Check edge function logs for sync success
3. Verify status updated in DTTracker

### Test Verification Sync

1. Submit contest entry or SM panel submission
2. Wait for verification to complete
3. Check sync queue for verification_completed events
4. Verify results appear in DTTracker

### Test Sync Queue Processing

Manually trigger queue processing:

```bash
curl -X POST \
  -H "x-cron-secret: <your-CRON_SECRET>" \
  -H "Content-Type: application/json" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

Expected response:
```json
{
  "processed": 5,
  "failed": 0,
  "skipped": 2
}
```

## Monitoring

### Check Edge Function Logs

1. Go to **Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Logs**
2. Filter for sync-related logs:
   - `[sync]` prefix for sync operations
   - `verification_completed` for verification syncs
   - `post_submitted` for post submission syncs

### Check Sync Queue Status

```bash
curl -X GET \
  -H "Authorization: Bearer <your-auth-token>" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status
```

Or query database directly:

```sql
SELECT 
  status,
  COUNT(*) as count,
  MAX(created_at) as latest
FROM dobble_tap_sync_queue
GROUP BY status;
```

### Check Failed Syncs

```sql
SELECT 
  id,
  event_type,
  entity_type,
  entity_id,
  error_message,
  attempts,
  created_at
FROM dobble_tap_sync_queue
WHERE status = 'failed'
ORDER BY created_at DESC
LIMIT 10;
```

## Troubleshooting

### Sync Not Working

1. **Check secrets are set:**
   ```bash
   supabase secrets list --project-ref <your-project-ref>
   ```

2. **Verify DTTracker API is accessible:**
   ```bash
   curl -X POST \
     -H "Authorization: Bearer <DTTRACKER_API_KEY>" \
     -H "Content-Type: application/json" \
     https://<DTTRACKER_API_URL>/api/webhooks/test
   ```

3. **Check edge function logs** for errors

4. **Verify sync queue has items:**
   ```sql
   SELECT COUNT(*) FROM dobble_tap_sync_queue WHERE status = 'pending';
   ```

### Cron Job Not Running

1. **Verify CRON_SECRET matches** in cron service and edge function secrets
2. **Check cron service logs** (if using external service)
3. **Test endpoint manually** to verify it works
4. **Check edge function logs** for authentication errors

### Contest Entry Trigger Not Firing

1. **Verify trigger exists:**
   ```sql
   SELECT * FROM pg_trigger WHERE tgname = 'trigger_queue_contest_entry_sync';
   ```

2. **Check trigger function:**
   ```sql
   SELECT * FROM pg_proc WHERE proname = 'queue_contest_entry_sync';
   ```

3. **Test trigger manually:**
   ```sql
   INSERT INTO contest_entries (campaign_id, creator_id, post_url, status)
   VALUES ('<test-campaign-id>', '<test-creator-id>', 'https://test.com', 'pending_review');
   
   -- Check if sync job was queued
   SELECT * FROM dobble_tap_sync_queue ORDER BY created_at DESC LIMIT 1;
   ```

## Next Steps

- Monitor sync queue regularly
- Set up alerts for failed syncs (if needed)
- Review sync logs weekly
- Adjust cron frequency based on volume

## Support

- Check `DTTRACKER_INTEGRATION_STATUS.md` for integration details
- Review `scripts/setup-cron-job.md` for cron setup options
- Check edge function logs for detailed error messages
