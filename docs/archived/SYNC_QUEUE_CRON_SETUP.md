# Sync Queue Cron Setup Guide

This guide explains how to set up automated processing of the DTTracker sync queue.

## What is the Sync Queue?

The **dobble_tap_sync_queue** table stores failed DTTracker sync attempts for retry with exponential backoff. When immediate sync fails (network issues, DTTracker downtime, etc.), the event is queued for later retry.

**Without automated processing**, failed syncs will never be retried and data won't reach DTTracker.

## Current Status

✅ **Endpoint Ready**: `/make-server-8061e72e/sync/process-queue` (POST)
✅ **Queue Table**: `dobble_tap_sync_queue` exists and working
⚠️ **Automation Needed**: No cron job configured yet

---

## How the Sync Queue Works

1. **Initial Sync Attempt**: When an event occurs (contest entry submitted, status changed, etc.), the system tries to sync to DTTracker immediately
2. **Failure Handling**: If sync fails after retries, event is added to `dobble_tap_sync_queue`
3. **Queue Processing**: Cron job calls `/sync/process-queue` every 5 minutes
4. **Retry Logic**: Queue processor retries failed syncs with exponential backoff:
   - Attempt 1: Immediate
   - Attempt 2: 1 second later
   - Attempt 3: 5 seconds later
   - Attempt 4: 30 seconds later
   - Attempt 5: 2 minutes later
   - Attempt 6: 10 minutes later
5. **Final State**: After 5 failed attempts, item marked as `failed` (manual intervention required)

---

## Setup Options

Choose ONE of the following methods to automate queue processing:

### Option 1: GitHub Actions (Recommended for GitHub-hosted projects)

**Pros**:
- Free for public repositories
- Easy to set up
- Logs available in GitHub UI
- No server required

**Steps**:

1. Create `.github/workflows/sync-queue-cron.yml`:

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
          curl -X POST \
            -H "Content-Type: application/json" \
            -H "x-cron-secret: ${{ secrets.CRON_SECRET }}" \
            "${{ secrets.SUPABASE_URL }}/functions/v1/make-server-8061e72e/sync/process-queue"

      - name: Log result
        run: echo "Sync queue processed at $(date)"
```

2. Add GitHub secrets:
   - Go to repository Settings → Secrets and variables → Actions
   - Add `CRON_SECRET`: Random secret string (e.g., `openssl rand -hex 32`)
   - Add `SUPABASE_URL`: Your Supabase project URL

3. Set environment variable in Supabase:
   ```bash
   supabase secrets set CRON_SECRET=your_random_secret_here
   ```

4. Commit and push the workflow file

5. Test manually:
   - Go to Actions tab → Process Sync Queue → Run workflow

---

### Option 2: Supabase Cron (pg_cron extension)

**Pros**:
- Runs directly in Supabase (no external service)
- Most reliable (same infrastructure)
- No secrets needed (internal call)

**Cons**:
- Requires Supabase Pro plan or higher
- Requires `pg_cron` extension

**Steps**:

1. Enable `pg_cron` in Supabase:
   - Go to Database → Extensions
   - Enable `pg_cron`

2. Create a SQL function to call the Edge Function:

```sql
CREATE OR REPLACE FUNCTION process_sync_queue_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM
    net.http_post(
      url := current_setting('app.supabase_url') || '/functions/v1/make-server-8061e72e/sync/process-queue',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.service_role_key')
      ),
      body := '{}'::jsonb
    );
END;
$$;
```

3. Schedule the cron job:

```sql
SELECT cron.schedule(
  'process-sync-queue',  -- Job name
  '*/5 * * * *',          -- Every 5 minutes
  'SELECT process_sync_queue_cron();'
);
```

4. Verify it's scheduled:

```sql
SELECT * FROM cron.job;
```

5. Check job run history:

```sql
SELECT * FROM cron.job_run_details
WHERE jobname = 'process-sync-queue'
ORDER BY start_time DESC
LIMIT 10;
```

---

### Option 3: External Cron Service (e.g., cron-job.org, EasyCron)

**Pros**:
- No code required
- Visual interface
- Email notifications on failures

**Cons**:
- Third-party dependency
- May have costs

**Steps (using cron-job.org as example)**:

1. Sign up at https://cron-job.org/

2. Create a new cron job:
   - **URL**: `https://your-project.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
   - **Schedule**: Every 5 minutes
   - **Method**: POST
   - **Headers**:
     ```
     Content-Type: application/json
     x-cron-secret: your_secret_here
     ```

3. Set Supabase environment variable:
   ```bash
   supabase secrets set CRON_SECRET=your_secret_here
   ```

4. Test the job manually from cron-job.org dashboard

---

### Option 4: Server Cron (Linux/Unix)

**Pros**:
- Full control
- No third-party service

**Cons**:
- Requires a server
- Must manage uptime yourself

**Steps**:

1. Create a script `/usr/local/bin/process-sync-queue.sh`:

```bash
#!/bin/bash

SUPABASE_URL="https://your-project.supabase.co"
CRON_SECRET="your_secret_here"

curl -X POST \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: $CRON_SECRET" \
  "$SUPABASE_URL/functions/v1/make-server-8061e72e/sync/process-queue"
```

2. Make it executable:
   ```bash
   chmod +x /usr/local/bin/process-sync-queue.sh
   ```

3. Add to crontab:
   ```bash
   crontab -e
   ```

   Add this line:
   ```
   */5 * * * * /usr/local/bin/process-sync-queue.sh >> /var/log/sync-queue.log 2>&1
   ```

4. View logs:
   ```bash
   tail -f /var/log/sync-queue.log
   ```

---

## Security Configuration

### Setting CRON_SECRET

The endpoint requires a secret to prevent unauthorized access.

**Generate a secure secret**:
```bash
openssl rand -hex 32
```

**Set in Supabase** (choose one method):

1. Via Supabase Dashboard:
   - Go to Project Settings → Edge Functions
   - Click "Manage secrets"
   - Add `CRON_SECRET` with your generated value

2. Via Supabase CLI:
   ```bash
   supabase secrets set CRON_SECRET=your_generated_secret
   ```

3. Via `.env` (for local development):
   ```bash
   echo "CRON_SECRET=your_generated_secret" >> .env
   ```

### Endpoint Authentication

The endpoint accepts authentication in 3 ways (in order of precedence):

1. **Cron Secret** (recommended for cron jobs):
   ```bash
   curl -H "x-cron-secret: your_secret" ...
   ```

2. **Admin User** (for manual testing):
   ```bash
   curl -H "Authorization: Bearer your_admin_jwt" ...
   ```

3. **No Auth** (if CRON_SECRET not set - DEV ONLY):
   - Anyone can call the endpoint
   - **DO NOT use in production**

---

## Testing Your Setup

### 1. Manual Test via curl

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: your_secret_here" \
  "https://your-project.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue"
```

**Expected response**:
```json
{
  "processed": 0,
  "failed": 0,
  "skipped": 0
}
```

### 2. Test with Pending Items

Add a test item to the queue:

```sql
INSERT INTO dobble_tap_sync_queue (
  event_type,
  entity_type,
  entity_id,
  payload,
  error_message,
  attempts,
  max_attempts,
  next_retry_at,
  status
) VALUES (
  'test_event',
  'test_entity',
  gen_random_uuid(),
  '{"eventType": "test_event", "timestamp": "2024-01-01T00:00:00Z", "data": {"test": true}}'::jsonb,
  'Test error',
  0,
  5,
  NOW(),
  'pending'
);
```

Call the endpoint again and verify `processed: 1` in response.

### 3. Check Queue Status

Get queue statistics:

```bash
curl -H "Authorization: Bearer your_admin_jwt" \
  "https://your-project.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status"
```

**Response**:
```json
{
  "pending": 0,
  "processing": 0,
  "completed": 5,
  "failed": 0,
  "oldest_pending": null,
  "newest_pending": null
}
```

### 4. View Queue Items Directly

```sql
SELECT
  status,
  COUNT(*) as count,
  MAX(created_at) as latest
FROM dobble_tap_sync_queue
GROUP BY status;
```

---

## Monitoring & Alerts

### View Logs

**Supabase Edge Function Logs**:
```bash
supabase functions logs make-server-8061e72e --follow
```

Look for:
- `[sync] Processing X queued items`
- `[sync] Success: Y synced to DTTracker`
- `[sync] All N attempts failed`

### Set Up Alerts

**Monitor for failed items**:

```sql
-- Get failed items count
SELECT COUNT(*)
FROM dobble_tap_sync_queue
WHERE status = 'failed';
```

**Alert when > 10 failed items**: Set up a cron job or monitoring service to check this count and send alerts.

### Database Function for Monitoring

```sql
CREATE OR REPLACE FUNCTION get_sync_queue_health()
RETURNS TABLE (
  status text,
  count bigint,
  oldest timestamp with time zone,
  newest timestamp with time zone
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sq.status::text,
    COUNT(*)::bigint,
    MIN(sq.created_at),
    MAX(sq.created_at)
  FROM dobble_tap_sync_queue sq
  GROUP BY sq.status;
END;
$$ LANGUAGE plpgsql;
```

---

## Troubleshooting

### Cron job not running

1. **Check cron service is active**:
   - GitHub Actions: Check Actions tab for workflow runs
   - pg_cron: `SELECT * FROM cron.job;`
   - Server cron: `sudo systemctl status cron`

2. **Verify schedule**:
   - `*/5 * * * *` = every 5 minutes
   - Test with `* * * * *` (every minute) temporarily

3. **Check logs**:
   - Look for execution errors
   - Verify endpoint is reachable

### "Unauthorized" error

1. **CRON_SECRET mismatch**:
   - Verify secret in Supabase matches secret in cron job
   - Check for typos, whitespace

2. **Missing environment variable**:
   ```bash
   supabase secrets list
   ```
   - Ensure `CRON_SECRET` is listed

3. **Try admin auth instead**:
   - Get admin JWT from Supabase dashboard
   - Use `Authorization: Bearer <jwt>` header

### Items not being processed

1. **Check `next_retry_at` timestamp**:
   ```sql
   SELECT id, next_retry_at, NOW()
   FROM dobble_tap_sync_queue
   WHERE status = 'pending'
   ORDER BY next_retry_at;
   ```
   - Items only process when `next_retry_at <= NOW()`

2. **Verify DTTracker API is reachable**:
   - Check `DTTRACKER_API_URL` environment variable
   - Test endpoint manually

3. **Review error messages**:
   ```sql
   SELECT error_message, attempts
   FROM dobble_tap_sync_queue
   WHERE status IN ('pending', 'failed')
   ORDER BY updated_at DESC
   LIMIT 10;
   ```

### Queue growing too large

1. **Increase processing frequency**:
   - Change from `*/5` to `*/1` (every minute)
   - Or increase batch size in `processSyncQueue` (currently 50)

2. **Check DTTracker health**:
   - If DTTracker is down, queue will grow
   - Items will fail and retry automatically

3. **Manual cleanup** (if needed):
   ```sql
   -- Delete old completed items (older than 7 days)
   DELETE FROM dobble_tap_sync_queue
   WHERE status = 'completed'
   AND created_at < NOW() - INTERVAL '7 days';
   ```

---

## Recommended Setup

**For Production**:
1. Use **Option 1 (GitHub Actions)** if your code is on GitHub
2. Or use **Option 2 (pg_cron)** if you have Supabase Pro
3. Set frequency to **every 5 minutes**
4. Set up monitoring alerts for failed items
5. Review failed items weekly

**For Development**:
1. Don't set `CRON_SECRET` (allows unauthenticated calls)
2. Call endpoint manually when testing
3. Or use GitHub Actions with manual trigger only

---

## Next Steps

After setting up automation:

1. ✅ Test with a real failed sync (disconnect DTTracker temporarily)
2. ✅ Monitor logs for first few days
3. ✅ Set up alerts for failed items > threshold
4. ✅ Schedule weekly review of permanently failed items
5. ✅ Document any DTTracker-specific error patterns

---

## Summary

| Method | Difficulty | Cost | Reliability | Best For |
|--------|-----------|------|-------------|----------|
| GitHub Actions | Easy | Free | High | GitHub projects |
| Supabase pg_cron | Medium | Pro plan | Highest | Production apps |
| External Service | Easy | Low | Medium | Quick setup |
| Server Cron | Hard | Server cost | Medium | Self-hosted |

**Recommendation**: Start with **GitHub Actions** (easiest), migrate to **pg_cron** when scaling to production.
