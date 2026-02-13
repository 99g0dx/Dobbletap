# Quote Callback Test Guide

## Test Overview

This test verifies that the quote callback from Dobbletap correctly:
1. Maps Dobbletap request ID → DTTracker request ID
2. Maps Dobbletap creator ID → DTTracker creator ID
3. UPSERTs the `creator_request_items` row with quote data
4. Quote appears in the DTTracker UI

## Test Cases

### Test Case #1 (Original)

| Field | Dobbletap ID | DTTracker ID |
|-------|--------------|--------------|
| Request | `ad540ba1-a536-479a-bf64-1f206aafd5a4` | `305a560e-d70e-41e4-89ea-6973258eacd8` |
| Creator | (Dobbletap creator ID) | `0be6f5e4-208e-4338-8655-8aa6973990b7` |
| Expected Quote | ₦567.80 (56780 cents) | |
| Expected Status | `quoted` | |

### Test Case #2 (Current) ✨

| Field | Dobbletap ID | DTTracker ID |
|-------|--------------|--------------|
| Request | `9ab7cc12-65b1-44de-b0dd-e1254feaa891` | `16021054-55bb-4edb-8a9c-6deac4fdbda3` |
| Creator | `29f99241-53d1-4f78-b9b0-2169f4a15a49` | `0be6f5e4-208e-4338-8655-8aa6973990b7` |
| Expected Quote | **12345 cents** | |
| Expected Status | `quoted` | |

## Step 1: Trigger the Callback

**For Test Case #2 (Current):**

**In Dobbletap's admin interface:**
1. Navigate to the request: `9ab7cc12-65b1-44de-b0dd-e1254feaa891`
2. Navigate to creator quote from: `29f99241-53d1-4f78-b9b0-2169f4a15a49`
3. Find the "Resend Webhook" or "Resend Callback" button
4. Click to trigger the callback to DTTracker

**Callback endpoint:**
```
https://ucbueapoexnxhttynfzy.supabase.co/functions/v1/creator-quote-callback
```

**Expected payload:**
- Request ID: `9ab7cc12-65b1-44de-b0dd-e1254feaa891`
- Creator ID: `29f99241-53d1-4f78-b9b0-2169f4a15a49`
- Quoted Amount: `12345` (cents)

## Step 2: Verify the Callback Was Received

### Option A: Check Edge Function Logs

```bash
supabase functions logs creator-quote-callback --project-ref qetwrowpllnkucyxoojp
```

Look for:
- ✅ Successful request processing (200 response)
- ✅ ID mapping logs showing Dobbletap → DTTracker conversion
- ✅ UPSERT operation completed
- ❌ Any error messages

### Option B: Run Verification Script

**For Test Case #2:**
```bash
/tmp/verify-quote-callback-test2.sh
```

**For Test Case #1:**
```bash
/tmp/verify-quote-callback.sh
```

These scripts will:
- Query the database for the quote data
- Check if the expected values are present
- Provide pass/fail results

## Step 3: Verify in Database

**For Test Case #2 (Current):**

Open Supabase SQL Editor and run:

```sql
SELECT
  cri.id,
  cri.status,
  cri.quoted_amount_cents,
  cri.quoted_currency,
  c.name as creator_name,
  c.id as creator_id
FROM creator_request_items cri
JOIN creators c ON c.id = cri.creator_id
WHERE cri.request_id = '16021054-55bb-4edb-8a9c-6deac4fdbda3';
```

**Expected result for Test Case #2:**
```
quoted_amount_cents: 12345 ✅
status: quoted ✅
creator_id: 0be6f5e4-208e-4338-8655-8aa6973990b7 ✅
quoted_currency: NGN
```

Or use the prepared SQL file:
```bash
cat /tmp/verify-quote-test2.sql
# Copy and paste into Supabase SQL Editor
```

---

**For Test Case #1:**

```sql
SELECT
  cri.id,
  cri.status,
  cri.quoted_amount_cents,
  cri.response_message,
  c.name as creator_name
FROM creator_request_items cri
JOIN creators c ON c.id = cri.creator_id
WHERE cri.request_id = '305a560e-d70e-41e4-89ea-6973258eacd8';
```

**Expected result for Test Case #1:**
```
quoted_amount_cents: 56780
status: quoted
creator_name: [Creator's name]
```

## Step 4: Verify in UI

**For Test Case #2:**
1. **Navigate to DTTracker UI** (admin or brand portal)
2. **Find the request:** `16021054-55bb-4edb-8a9c-6deac4fdbda3`
3. **Check creator responses:**
   - Creator `0be6f5e4-208e-4338-8655-8aa6973990b7` should show:
     - Status: "Quoted"
     - Amount: **₦123.45** (12345 cents)

**For Test Case #1:**
1. **Navigate to DTTracker UI** (admin or brand portal)
2. **Find the request:** `305a560e-d70e-41e4-89ea-6973258eacd8`
3. **Check creator responses:**
   - Creator `0be6f5e4-208e-4338-8655-8aa6973990b7` should show:
     - Status: "Quoted"
     - Amount: ₦567.80

## Troubleshooting

### Callback Not Received
- Check Dobbletap logs to confirm webhook was sent
- Verify callback URL is correct in Dobbletap settings
- Check network connectivity

### 401 Unauthorized Error
- Verify `SYNC_API_KEY` in Dobbletap's webhook configuration
- Check Edge Function authentication logic

### ID Mapping Failed
- Verify sync mapping exists in `sync_id_mappings` table:
  ```sql
  SELECT * FROM sync_id_mappings
  WHERE dttracker_entity_type = 'creator_request'
    AND dobbletap_id = 'ad540ba1-a536-479a-bf64-1f206aafd5a4';
  ```

### Quote Not Appearing in UI
- Check database query (Step 3) first
- If data is in DB but not in UI:
  - Clear browser cache
  - Check UI query filters
  - Verify creator is associated with logged-in user

## Success Criteria

- ✅ Edge Function logs show successful processing
- ✅ Database query returns `quoted_amount_cents = 56780`
- ✅ Database query returns `status = 'quoted'`
- ✅ UI displays the quote for the creator
- ✅ No errors in Edge Function logs

## Quick Reference

### Current Test (Test Case #2)

**Trigger in Dobbletap:**
- Request: `9ab7cc12-65b1-44de-b0dd-e1254feaa891`
- Creator: `29f99241-53d1-4f78-b9b0-2169f4a15a49`

**Verify in DTTracker:**
```bash
# Run verification script
/tmp/verify-quote-callback-test2.sh

# Or query directly
# Request ID: 16021054-55bb-4edb-8a9c-6deac4fdbda3
# Expected: quoted_amount_cents = 12345
```

**SQL Verification:**
```sql
SELECT cri.id, cri.status, cri.quoted_amount_cents, c.name
FROM creator_request_items cri
JOIN creators c ON c.id = cri.creator_id
WHERE cri.request_id = '16021054-55bb-4edb-8a9c-6deac4fdbda3';
```

## Related Files

- Callback endpoint: `supabase/functions/creator-quote-callback/index.ts`
- Test Case #2 verification: `/tmp/verify-quote-callback-test2.sh`
- Test Case #2 SQL: `/tmp/verify-quote-test2.sql`
- Test Case #1 verification: `/tmp/verify-quote-callback.sh`
- Test Case #1 SQL: `/tmp/verify-quote.sql`
- Environment config: [.env](.env)

---

**Last Updated:** 2026-02-08
**Status:** Ready for testing (Test Case #2)
