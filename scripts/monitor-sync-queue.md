# Monitor DTTracker Sync Queue

Routine checks for Edge Function logs and the `dobble_tap_sync_queue` table to catch failed or stuck syncs.

## Where to check Edge Function logs

1. **Supabase Dashboard** → **Edge Functions** → **`make-server-8061e72e`** → **Logs**
2. **What to look for:**
   - `[sync]` prefix – sync operations and retries
   - Non-200 responses from DTTracker (4xx/5xx)
   - `Failed to sync`, `queue for retry`, or stack traces

Filter by time range and search for `sync` or `error` when investigating.

## How to check the queue

### Option 1: API (admin auth required)

```bash
curl -X GET \
  -H "Authorization: Bearer <your-auth-token>" \
  https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/queue-status
```

Returns `pending`, `failed`, and recent failed rows (e.g. `recentFailed`).

### Option 2: SQL in Supabase SQL Editor

**Counts by status:**

```sql
SELECT 
  status,
  COUNT(*) as count,
  MAX(created_at) as latest
FROM dobble_tap_sync_queue
GROUP BY status;
```

**Recent failed syncs:**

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

**Pending count:**

```sql
SELECT COUNT(*) FROM dobble_tap_sync_queue WHERE status = 'pending';
```

## How often to check

- **Routine:** Daily or after any DTTracker/connectivity change
- **Dig in when:**
  - `failed` count > 0
  - `pending` count stays high for hours
  - You see sync errors in Edge Function logs

## Stuck items

**Spot stuck pending:**

- Same `pending` count over multiple hours, or
- Rows with `status = 'pending'` and `next_retry_at` in the past

**What to do:**

1. **Retry processing:** Trigger process-queue (cron or manually):
   ```bash
   curl -X POST \
     -H "x-cron-secret: <CRON_SECRET>" \
     -H "Content-Type: application/json" \
     https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
   ```
2. **Inspect failures:** Use the "Recent failed syncs" SQL above; read `error_message` and `event_type`.
3. **Fix config:** Check secrets (e.g. `DTTRACKER_API_URL`, `DTTRACKER_API_KEY`), DTTracker status, and Edge Function logs. See [DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md) → Troubleshooting.

## More help

- **Secrets, cron, triggers:** [DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md) – Troubleshooting
- **Cron setup:** [scripts/setup-cron-job.md](setup-cron-job.md)
