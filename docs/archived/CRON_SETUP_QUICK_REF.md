# Sync Queue Cron Setup - Quick Reference

## Endpoint Details

**URL:**
```
POST https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

**Headers:**
```
x-cron-secret: <your-CRON_SECRET>
Content-Type: application/json
```

**Schedule:** Every 5-10 minutes (`*/5 * * * *` or `*/10 * * * *`)

## Quick Setup Options

### Option 1: cron-job.org (2 minutes)

1. Go to [cron-job.org](https://cron-job.org) → Sign up/Login
2. Click "Create cronjob"
3. Fill in:
   - **Title**: DTTracker Sync Queue
   - **Address**: `https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
   - **Request method**: POST
   - **Request headers**: `x-cron-secret: <your-CRON_SECRET>`
   - **Schedule**: `*/5 * * * *` (every 5 minutes)
4. Click "Create cronjob"
5. Done! ✅

### Option 2: GitHub Actions (5 minutes)

1. Create `.github/workflows/sync-queue.yml` (already created in repo)
2. Go to GitHub repo → Settings → Secrets → Actions
3. Add secrets:
   - `CRON_SECRET`: Your cron secret
   - `SUPABASE_PROJECT_REF`: Your Supabase project ref
4. Commit and push
5. Done! ✅ (runs automatically every 5 minutes)

### Option 3: Supabase pg_cron (if available)

Run in SQL Editor:

```sql
SELECT cron.schedule(
  'process-sync-queue',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue',
    headers := jsonb_build_object(
      'x-cron-secret', '<your-CRON_SECRET>',
      'Content-Type', 'application/json'
    )
  );
  $$
);
```

## Test Manually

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

## Generate CRON_SECRET

```bash
openssl rand -hex 32
```

Or use any random string (keep it secret!)

## Verify It's Working

1. Check edge function logs for sync activity
2. Query sync queue:
   ```sql
   SELECT status, COUNT(*) 
   FROM dobble_tap_sync_queue 
   GROUP BY status;
   ```
3. Look for `processed` count increasing over time

## Troubleshooting

- **401 Unauthorized**: Check CRON_SECRET matches edge function secret
- **No items processed**: Check if queue has pending items
- **500 Error**: Check edge function logs for details

For detailed setup, see `DEPLOYMENT_GUIDE.md` or `scripts/setup-cron-job.md`
