# Production Callback Configuration Guide

**Date**: February 8, 2026
**Status**: ✅ Ready for deployment

---

## ✅ Callback Verified Working

The callback endpoint is **tested and functional**:

```bash
Endpoint: https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
Status: 200 OK ✅
Response: {"success":true,"message":"Quote received successfully"}
```

---

## 🚀 Deployment Steps

### Step 1: Set Environment Variables in Supabase

**Go to**: [Supabase Dashboard](https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/settings/functions)

**Add/Update these Edge Function Secrets**:

```bash
DTTRACKER_CALLBACK_URL=https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
SYNC_API_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c
DTTRACKER_API_URL=https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e
```

### Step 2: Deploy Updated Edge Function

```bash
cd /Users/admin/Downloads/Dobbletap

# Deploy the function with new diagnostic endpoint
supabase functions deploy make-server-8061e72e
```

### Step 3: Verify Configuration

After deployment, test the diagnostic endpoint:

```bash
curl https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/diagnostic/callback-config \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c"
```

**Expected Response**:
```json
{
  "configured": {
    "DTTRACKER_CALLBACK_URL": true,
    "SYNC_API_KEY": true,
    "DTTRACKER_API_KEY": false,
    "DTTRACKER_API_URL": true
  },
  "values": {
    "DTTRACKER_CALLBACK_URL": "https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback",
    "effective_callback_url": "https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback",
    "SYNC_API_KEY": "eyJhbGciOi...",
    "effective_api_key": "eyJhbGciOi...",
    "DTTRACKER_API_URL": "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e"
  },
  "status": "ready",
  "ready_for_callbacks": true
}
```

✅ If `ready_for_callbacks: true` → Configuration is correct!

---

## 🧪 Test with Real Quote

### Test Request Details

Use the existing test data:

- **Dobbletap Request ID**: `a39b0a99-d3fa-43da-ac68-24aab3e78395`
- **DTTracker Request ID**: `067f722d-fc5f-4402-9c48-e830e6192599`
- **Creator ID**: `29f99241-53d1-4f78-b9b0-2169f4a15a49`

### Trigger Quote

**Option 1: Via API**

Submit a quote through Dobbletap's API:

```bash
curl -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/creator-requests/a39b0a99-d3fa-43da-ac68-24aab3e78395/respond" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <CREATOR_JWT>" \
  -d '{
    "status": "accepted",
    "quoted_amount": 30000,
    "response_message": "I can deliver this campaign"
  }'
```

**Option 2: Via UI**

1. Login as creator with ID `29f99241-53d1-4f78-b9b0-2169f4a15a49`
2. Navigate to request `a39b0a99-d3fa-43da-ac68-24aab3e78395`
3. Submit a quote for ₦30,000

### Verify Callback Was Sent

**Check Edge Function Logs**:

Go to: [Supabase Functions Logs](https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs)

Look for:
```
[dttracker-callback] Using key prefix: eyJhbGciOi...
DTTracker callback successful (or failed with status code)
```

**Check DTTracker Database**:

```sql
SELECT
  id,
  dobble_tap_request_id,
  -- Add your actual quote fields here
FROM creator_requests
WHERE dobble_tap_request_id = 'a39b0a99-d3fa-43da-ac68-24aab3e78395';
```

---

## 📊 How It Works

### Automatic Flow

```
1. Creator submits quote on Dobbletap
   ↓
2. POST /creator-requests/:id/respond endpoint receives request
   ↓
3. Code saves quote to Dobbletap database
   ↓
4. Code checks: if (dttrackerCallbackUrl && syncApiKey && dttrackerRequestId)
   ↓
5. YES → Send callback to DTTracker
   ↓
6. DTTracker receives callback at:
   https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
   ↓
7. DTTracker maps Dobbletap IDs → DTTracker IDs
   ↓
8. DTTracker updates its database with quote data
   ↓
9. Brand sees quote in DTTracker UI ✅
```

### Code Location

The callback logic is in:
- **File**: `supabase/functions/make-server-8061e72e/index.ts`
- **Lines**: 4260-4354 (POST /creator-requests/:id/respond)

### What Gets Sent

```json
{
  "request_id": "a39b0a99-d3fa-43da-ac68-24aab3e78395",
  "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
  "dobble_tap_creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
  "status": "accepted",
  "quoted_amount": 30000,
  "response_message": "I can deliver this campaign",
  "responded_at": "2026-02-08T15:00:00Z"
}
```

---

## ✅ Success Checklist

- [ ] Environment variables set in Supabase Dashboard
- [ ] Edge Function deployed
- [ ] Diagnostic endpoint shows `ready_for_callbacks: true`
- [ ] Test quote submitted
- [ ] Edge Function logs show callback attempt
- [ ] DTTracker receives callback (200 OK)
- [ ] DTTracker database updated with quote
- [ ] Quote visible in DTTracker UI

---

## 🐛 Troubleshooting

### Diagnostic shows `missing_config`

**Problem**: Environment variables not set correctly

**Solution**:
1. Double-check env vars in Supabase Dashboard
2. Redeploy function after setting env vars
3. Wait 1-2 minutes for changes to propagate

### Edge Function logs show "Missing DTTracker request id - callback skipped"

**Problem**: Request mapping doesn't exist

**Solution**:
```sql
-- Check if mapping exists
SELECT id, dttracker_request_id, synced_to_dttracker
FROM creator_requests
WHERE id = 'a39b0a99-d3fa-43da-ac68-24aab3e78395';

-- If dttracker_request_id is NULL, the request wasn't synced properly
-- You may need to manually set it or re-sync from DTTracker
```

### Callback returns 401

**Problem**: Wrong API key

**Solution**: Use the correct `SYNC_API_KEY` provided in this guide

### Callback returns 404

**Problem**: Request doesn't exist in DTTracker or mapping is wrong

**Solution**: Verify the request was synced to DTTracker first

---

## 📞 Support

If issues persist after following this guide:

1. Check Edge Function logs for error details
2. Verify env vars with diagnostic endpoint
3. Test callback manually with curl command
4. Contact DTTracker team with:
   - Request IDs (both Dobbletap and DTTracker)
   - Error logs from Edge Function
   - Response from diagnostic endpoint

---

## 🎯 Next Steps

After successful configuration:

1. **Monitor**: Check logs for first few real quotes
2. **Verify**: Confirm quotes appear in DTTracker UI
3. **Remove**: Delete diagnostic endpoint after confirming everything works
4. **Document**: Update your team docs with callback flow

---

**Last Updated**: February 8, 2026
**Status**: ✅ Ready for production deployment
