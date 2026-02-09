# DTTracker Callback Not Working - Diagnosis & Fix

**Date**: February 8, 2026
**Status**: ⚠️ Callback Skipped - Missing DTTracker IDs

---

## 🔍 Problem

Quotes are being saved in Dobbletap's database ✅, but callbacks are NOT reaching DTTracker's database ❌.

### Evidence

**Dobbletap DB (Working)**:
```json
{
  "id": "8b5529b7-4528-41e4-b021-694b1feacfb0",
  "request_id": "b48badc4-06fc-4dff-ab2b-58eeece34a22",
  "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
  "status": "accepted",
  "quoted_amount": 26890,
  "responded_at": "2026-02-08 19:18:35.181+00"
}
```

**DTTracker DB (Empty)**:
- No corresponding record exists

---

## 🕵️ Root Cause Analysis

### The Callback Logic

Looking at the Edge Function code ([index.ts:4322-4375]()), the callback is sent ONLY if:

```typescript
if (dttrackerCallbackUrl && dttrackerApiKey && dttrackerRequestId) {
  // Send callback
} else if (!dttrackerRequestId) {
  return c.json({
    warning: "Missing DTTracker request id - callback skipped"
  });
}
```

**Key requirement**: The `creator_request` MUST have a `dttracker_request_id` set!

### What's Happening

The most likely scenario:

1. ✅ Frontend submits quote
2. ✅ Backend saves to Dobbletap DB
3. ❌ Backend checks for `dttracker_request_id`
4. ❌ Field is NULL → Callback is SKIPPED
5. ❌ No data reaches DTTracker

### Diagnostic Results

**Callback Configuration** (✅ Working):
```json
{
  "DTTRACKER_CALLBACK_URL": "https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback",
  "SYNC_API_KEY": "configured",
  "status": "ready",
  "ready_for_callbacks": true
}
```

**Callback Endpoint Test** (❌ Auth Failing):
```
POST https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
Status: 401 Unauthorized
```

**Possible Issues**:
1. `creator_requests.dttracker_request_id` is NULL → **Most likely**
2. `creators.dttracker_creator_id` is NULL → Callback has no creator mapping
3. DTTracker callback endpoint auth is misconfigured
4. SYNC_API_KEY mismatch between systems

---

## ✅ Solution

### Step 1: Check if DTTracker IDs are Set

Run this SQL in **Supabase SQL Editor**:

```sql
-- File: /tmp/check-dttracker-ids.sql

SELECT
  cri.id as item_id,
  cri.request_id,
  cr.dttracker_request_id,  -- ← This must NOT be NULL
  c.dttracker_creator_id     -- ← This should also be set
FROM creator_request_items cri
JOIN creator_requests cr ON cr.id = cri.request_id
JOIN creators c ON c.creator_id = cri.creator_id
WHERE cri.id = '8b5529b7-4528-41e4-b021-694b1feacfb0';
```

**Expected result**:
```
item_id: 8b5529b7-4528-41e4-b021-694b1feacfb0
request_id: b48badc4-06fc-4dff-ab2b-58eeece34a22
dttracker_request_id: NULL  ← ❌ This is the problem!
dttracker_creator_id: NULL  ← ⚠️ Also needs to be set
```

### Step 2: Set the DTTracker IDs

You need to link the Dobbletap records to their DTTracker counterparts.

**Option A: If you know the DTTracker IDs**

```sql
-- Update the creator_request with DTTracker request ID
UPDATE creator_requests
SET dttracker_request_id = '<dttracker_request_id_from_dttracker_db>'
WHERE id = 'b48badc4-06fc-4dff-ab2b-58eeece34a22';

-- Update the creator with DTTracker creator ID
UPDATE creators
SET dttracker_creator_id = '<dttracker_creator_id_from_dttracker_db>'
WHERE creator_id = '29f99241-53d1-4f78-b9b0-2169f4a15a49';
```

**Option B: If DTTracker IDs don't exist yet**

You need to:
1. Create the request in DTTracker first
2. Get the DTTracker `request_id` and `creator_id`
3. Store them in Dobbletap using the SQL above

### Step 3: Manually Send the Callback (Workaround)

Since the quote already exists but callback was skipped, you can manually trigger it:

```bash
# Get the DTTracker IDs first
DTTRACKER_REQUEST_ID="<from_dttracker_db>"
DTTRACKER_CREATOR_ID="<from_dttracker_db>"

# Send the callback manually
curl -X POST "https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback" \
  -H "Content-Type: application/json" \
  -H "x-sync-api-key: bc1abde09ae20399242ab4d83b9fa3f802411070ced7693845630061e0e2634e" \
  -d '{
    "request_id": "'$DTTRACKER_REQUEST_ID'",
    "creator_id": "'$DTTRACKER_CREATOR_ID'",
    "dobble_tap_creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
    "status": "accepted",
    "quoted_amount": 26890,
    "responded_at": "2026-02-08T19:18:35.181Z"
  }'
```

### Step 4: Fix DTTracker Callback Authentication

The callback endpoint is returning 401 Unauthorized. Check:

1. **DTTracker Edge Function** - Verify it's deployed
2. **Auth Method** - What authentication does it expect?
3. **API Key** - Verify `SYNC_API_KEY` matches on both sides

**Check DTTracker function code**:
```typescript
// What auth method does it use?
// - x-sync-api-key header?
// - Authorization Bearer token?
// - apikey header?
```

### Step 5: Future Requests - Set IDs During Creation

When creating new `creator_requests`, always set the `dttracker_request_id`:

```sql
INSERT INTO creator_requests (
  -- ... other fields
  dttracker_request_id  -- ← Don't forget this!
) VALUES (
  -- ... other values
  '<dttracker_request_id>'
);
```

---

## 🔧 Quick Test Script

After setting the DTTracker IDs, test if callbacks work:

```bash
# Submit a new quote on a request that HAS dttracker_request_id set
# Then check if it appears in DTTracker DB
```

---

## 📊 Callback Flow

### Current Flow (Broken)

```
User submits quote
   ↓
Dobbletap saves to DB ✅
   ↓
Check dttracker_request_id
   ↓
dttracker_request_id is NULL ❌
   ↓
Skip callback → Return success with warning
   ↓
DTTracker never receives data ❌
```

### Fixed Flow

```
User submits quote
   ↓
Dobbletap saves to DB ✅
   ↓
Check dttracker_request_id
   ↓
dttracker_request_id exists ✅
   ↓
Send callback to DTTracker
   ↓
DTTracker receives and saves ✅
```

---

## 🔍 Debugging Steps

### 1. Check Edge Function Logs

Look for these log messages:

```
Dashboard: https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs

Search for:
- "[dttracker-callback]" - Callback attempt logs
- "Missing DTTracker request id" - Callback skipped
- "DTTracker callback failed" - Callback sent but failed
```

### 2. Check What the Code Does

From [index.ts:4375-4379]():

```typescript
} else if (!dttrackerRequestId) {
  return c.json({
    success: true,
    message: "Response recorded successfully",
    warning: "Missing DTTracker request id - callback skipped",
    // ...
  });
}
```

**If you see this warning in the response**, it confirms the `dttracker_request_id` is NULL.

### 3. Verify Callback Payload

The Edge Function sends:

```json
{
  "request_id": "<dttracker_request_id>",  // ← From creator_requests table
  "creator_id": "<dttracker_creator_id>",  // ← From creators table
  "dobble_tap_creator_id": "<creator_id>",
  "status": "accepted",
  "quoted_amount": 26890,
  "response_message": null,
  "responded_at": "2026-02-08T19:18:35.181Z"
}
```

---

## 📝 Summary

### Issues Found

1. ❌ `creator_requests.dttracker_request_id` is likely NULL
2. ❌ `creators.dttracker_creator_id` is likely NULL
3. ⚠️ DTTracker callback endpoint returns 401 (auth issue)
4. ✅ Callback configuration is correct (URL and API key set)
5. ✅ Quote submission works (saves to Dobbletap DB)

### Immediate Actions

1. **Run** `/tmp/check-dttracker-ids.sql` to confirm NULL values
2. **Get** DTTracker request/creator IDs from DTTracker database
3. **Update** Dobbletap records with DTTracker IDs
4. **Test** by submitting a new quote
5. **Verify** callback reaches DTTracker

### Root Cause

The callback is being **skipped** because the Edge Function can't find the `dttracker_request_id` to send in the callback payload.

### Fix

Set the `dttracker_request_id` and `dttracker_creator_id` fields in Dobbletap's database to link records between the two systems.

---

## 🔗 Files

- **Diagnostic SQL**: [/tmp/check-dttracker-ids.sql]()
- **Edge Function**: [supabase/functions/make-server-8061e72e/index.ts:4322-4379]()
- **Callback Config**: [CALLBACK_DEPLOYMENT_SUCCESS.md]()

---

**Next Steps**: Run the diagnostic SQL and report back the results so we can set the correct DTTracker IDs.
