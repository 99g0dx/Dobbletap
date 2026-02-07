# Sync Queue Cron Job Setup

The sync queue processes failed DTTracker syncs. Set up a cron job to call the processing endpoint regularly.

## Endpoint Details

**URL:**

```
POST https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

**Headers:**

```
Authorization: Bearer <CRON_SECRET>
Content-Type: application/json
```

**Response:**

```json
{
  "processed": 5,
  "failed": 0,
  "skipped": 2
}
```

## Setup Options

### Option 1: External Cron Service (Easiest)

#### Using cron-job.org

1. Sign up at [cron-job.org](https://cron-job.org)
2. Create a new cron job
3. Set URL: `https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
4. Method: POST
5. Headers: `Authorization: Bearer <CRON_SECRET>`
6. Schedule: Every 5-10 minutes
7. Save and activate

#### Using EasyCron

1. Sign up at [EasyCron](https://www.easycron.com)
2. Create new cron job
3. Set URL and headers as above
4. Schedule: Every 5-10 minutes

### Option 2: GitHub Actions (Free)

Create `.github/workflows/sync-queue.yml`:

```yaml
name: Process Sync Queue

on:
  schedule:
    - cron: "*/10 * * * *" # Every 10 minutes
  workflow_dispatch: # Allow manual trigger

jobs:
  process-queue:
    runs-on: ubuntu-latest
    steps:
      - name: Process Sync Queue
        run: |
          curl -X POST \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            -H "Content-Type: application/json" \
            https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

Set `CRON_SECRET` in GitHub repository secrets.

### Option 3: Supabase pg_cron (Advanced)

Requires database access and pg_cron extension enabled.

```sql
-- Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule sync queue processing every 10 minutes
SELECT cron.schedule(
  'process-sync-queue',
  '*/10 * * * *',  -- Every 10 minutes
  $$
  SELECT net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <CRON_SECRET>',
      'Content-Type', 'application/json'
    )
  ) AS request_id;
  $$
);
```

### Option 4: Manual Testing

Test the endpoint manually:

```bash
curl -X POST \
  -H "Authorization: Bearer <CRON_SECRET>" \
  -H "Content-Type: application/json" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
```

## Monitoring

### Check Queue Status

```bash
curl -X GET \
  -H "Authorization: Bearer <your-auth-token>" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status
```

Or call from admin dashboard (if implemented).

### Check Edge Function Logs

1. Go to Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Logs
2. Filter for sync-related logs
3. Look for errors or warnings

## Recommended Schedule

- **Development**: Every 10-15 minutes (or manual)
- **Production**: Every 5-10 minutes
- **High Volume**: Every 2-5 minutes

## Troubleshooting

### 401 Unauthorized

- Verify `CRON_SECRET` matches the secret set in edge function
- Check Authorization header format: `Bearer <secret>`

### 500 Internal Server Error

- Check edge function logs for details
- Verify database connection (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
- Check if sync queue table exists (run migrations)

### No Items Processed

- Check if there are pending items in `dobble_tap_sync_queue` table
- Verify items have `status = 'pending'` and `next_retry_at <= NOW()`
- Check if DTTracker API is accessible (if configured)
