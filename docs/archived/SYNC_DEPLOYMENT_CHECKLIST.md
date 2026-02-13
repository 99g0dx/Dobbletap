# DTTracker Sync Deployment Checklist

Use this checklist to ensure all sync functionality is properly deployed and configured.

## Pre-Deployment

- [ ] Supabase CLI installed and logged in
- [ ] Project linked: `supabase link --project-ref <ref>`
- [ ] DTTracker credentials ready:
  - [ ] DTTRACKER_API_URL
  - [ ] DTTRACKER_API_KEY
  - [ ] DTTRACKER_WEBHOOK_SECRET
- [ ] CRON_SECRET generated (use `openssl rand -hex 32`)

## Step 1: Database Migrations

- [ ] Run migration: `20260203000004_contest_entry_sync_trigger.sql`
  ```bash
  supabase db push
  ```
  Or manually in SQL Editor

- [ ] Verify trigger created:
  ```sql
  SELECT * FROM pg_trigger WHERE tgname = 'trigger_queue_contest_entry_sync';
  ```

- [ ] (Optional) Run migration: `20260203000005_sync_queue_cron.sql`
  - Only needed if using pg_cron

## Step 2: Deploy Edge Function

- [ ] Deploy function:
  ```bash
  ./scripts/deploy-edge-function.sh
  ```
  Or:
  ```bash
  supabase functions deploy make-server-8061e72e --no-verify-jwt
  ```

- [ ] Verify deployment:
  ```bash
  supabase functions list
  ```

## Step 3: Set Edge Function Secrets

Go to **Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets**

- [ ] `SUPABASE_URL` (should already be set)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` (should already be set)
- [ ] `PAYSTACK_SECRET_KEY` (should already be set)
- [ ] `DTTRACKER_API_URL` ⭐ NEW
- [ ] `DTTRACKER_API_KEY` ⭐ NEW
- [ ] `DTTRACKER_WEBHOOK_SECRET` ⭐ NEW
- [ ] `CRON_SECRET` ⭐ NEW

Verify secrets:
```bash
supabase secrets list --project-ref <your-project-ref>
```

## Step 4: Test Sync Endpoints

- [ ] Test sync queue status:
  ```bash
  ./scripts/test-sync-endpoints.sh <project-ref> <auth-token>
  ```

- [ ] Test contest entry submission sync (manual):
  - Create contest entry in app
  - Check sync queue for new entry
  - Verify sync succeeds

- [ ] Test status change sync:
  - Accept/decline offer in app
  - Check edge function logs for sync
  - Verify status updated in DTTracker

## Step 5: Set Up Cron Job

Choose one option:

### Option A: External Cron Service (Recommended)

- [ ] Choose service: cron-job.org, EasyCron, etc.
- [ ] Create cron job with:
  - URL: `https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue`
  - Method: POST
  - Header: `x-cron-secret: <your-secret>`
  - Schedule: `*/5 * * * *` (every 5 minutes)
- [ ] Test cron job manually
- [ ] Verify it runs successfully

### Option B: GitHub Actions

- [ ] `.github/workflows/sync-queue.yml` exists (already created)
- [ ] Set GitHub secrets:
  - `CRON_SECRET`
  - `SUPABASE_PROJECT_REF`
- [ ] Push to repository
- [ ] Verify workflow runs (check Actions tab)

### Option C: Supabase pg_cron

- [ ] Enable pg_cron extension in Supabase Dashboard
- [ ] Run SQL from `20260203000005_sync_queue_cron.sql`
- [ ] Verify cron job scheduled:
  ```sql
  SELECT * FROM cron.job WHERE jobname = 'process-sync-queue';
  ```

## Step 6: Verify Integration

### Test Contest Entry Flow

- [ ] Creator submits contest entry
- [ ] Check `dobble_tap_sync_queue` table for queued sync
- [ ] Wait for cron to process (or trigger manually)
- [ ] Verify entry synced to DTTracker
- [ ] Check edge function logs for success

### Test Status Change Flow

- [ ] Creator accepts offer
- [ ] Check edge function logs for sync call
- [ ] Verify status updated in DTTracker
- [ ] Test decline offer sync

### Test Verification Flow

- [ ] Submit contest entry or SM panel submission
- [ ] Wait for verification to complete
- [ ] Check sync queue for `verification_completed` event
- [ ] Verify verification results synced to DTTracker

### Test Sync Queue Processing

- [ ] Manually trigger queue processing:
  ```bash
  curl -X POST \
    -H "x-cron-secret: <your-secret>" \
    https://<project-ref>.supabase.co/functions/v1/make-server-8061e72e/sync/process-queue
  ```
- [ ] Verify response shows processed items
- [ ] Check sync queue status decreases

## Step 7: Monitoring Setup

- [ ] Set up monitoring for sync queue:
  - Check queue status regularly
  - Monitor failed syncs
  - Review edge function logs

- [ ] Create alerts (optional):
  - Alert on high failed sync count
  - Alert on cron job failures
  - Alert on DTTracker API errors

## Troubleshooting

If something doesn't work:

1. **Check edge function logs:**
   - Supabase Dashboard → Edge Functions → Logs
   - Look for `[sync]` prefix messages

2. **Check sync queue:**
   ```sql
   SELECT status, COUNT(*) 
   FROM dobble_tap_sync_queue 
   GROUP BY status;
   ```

3. **Verify secrets:**
   ```bash
   supabase secrets list --project-ref <ref>
   ```

4. **Test endpoints manually:**
   - Use `scripts/test-sync-endpoints.sh`
   - Or curl commands from `DEPLOYMENT_GUIDE.md`

5. **Check DTTracker connectivity:**
   - Verify API URL is correct
   - Test API key works
   - Check webhook secret matches

## Documentation

- [ ] Read `DEPLOYMENT_GUIDE.md` for detailed instructions
- [ ] Read `CRON_SETUP_QUICK_REF.md` for cron quick reference
- [ ] Read `DTTRACKER_INTEGRATION_STATUS.md` for integration details
- [ ] Bookmark `scripts/setup-cron-job.md` for cron options

## Success Criteria

✅ All sync endpoints respond correctly  
✅ Contest entries sync automatically  
✅ Status changes sync immediately  
✅ Verification results sync after completion  
✅ Sync queue processes failed syncs  
✅ Cron job runs on schedule  
✅ No errors in edge function logs  

## Next Steps After Deployment

- Monitor sync queue for first 24 hours
- Review sync logs weekly
- Adjust cron frequency if needed
- Set up alerts for failures
- Document any custom configurations

---

**Need Help?**
- Check `DEPLOYMENT_GUIDE.md` for detailed troubleshooting
- Review edge function logs for specific errors
- Verify all secrets are set correctly
