# Dobbletap ↔ DTTracker: Current Status (Creator Requests / Quotes)

**Date**: 2026-02-08  
**Owner**: Dobbletap Team  
**Scope**: Creator Requests + Quote Callback flow

---

## ✅ What Is Working

1) **Creator requests visible in Dobbletap UI**
- Requests are loading from `creator_request_items` with nested `creator_requests`.
- UI now shows the requests list (embedded on Work page).

2) **Creator response endpoint in Dobbletap**
- `POST /make-server-8061e72e/creator-requests/:id/respond`
- Validates JWT and ownership.
- Updates `creator_request_items` with:
  - `status`
  - `quoted_amount`
  - `response_message`
  - `responded_at`

3) **JWT verification on Edge Function fixed**
- Function now deployed with `--no-verify-jwt`.
- Requests reach the handler (no gateway 401).

---

## ❌ What Is Failing

**Dobbletap → DTTracker callback** is still returning **401 Unauthorized**.

Log example:
```
DTTracker callback failed: 401 {"error":"Unauthorized"}
```

This means the **auth key being sent from Dobbletap does not match the SYNC_API_KEY expected by DTTracker**.

---

## Root Cause

Mismatch between the **DTTracker SYNC_API_KEY** and the **Dobbletap DTTRACKER_API_KEY / SYNC_API_KEY**.

### DTTracker (project: ucbueapoexnxhttynfzy)
```
SYNC_API_KEY = bc1abde09ae20399242ab4d83b9fa3f802411070ced7693845630061e0e2634e
```

### Dobbletap (project: qetwrowpllnkucyxoojp)
```
DTTRACKER_API_KEY = b51f0955...
SYNC_API_KEY      = b51f0955...
```

Dobbletap is still sending the **b51f...** key, so DTTracker rejects it.

---

## Required Fix

Update Dobbletap secrets to match DTTracker’s key:

```bash
supabase secrets set \
  DTTRACKER_API_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1" \
  DTTRACKER_API_KEY="bc1abde09ae20399242ab4d83b9fa3f802411070ced7693845630061e0e2634e" \
  SYNC_API_KEY="bc1abde09ae20399242ab4d83b9fa3f802411070ced7693845630061e0e2634e" \
  --project-ref qetwrowpllnkucyxoojp
```

Then redeploy:

```bash
supabase functions deploy make-server-8061e72e \
  --project-ref qetwrowpllnkucyxoojp \
  --no-verify-jwt
```

Verify keys:
```bash
supabase secrets list --project-ref qetwrowpllnkucyxoojp | grep -E "DTTRACKER_API_KEY|SYNC_API_KEY"
```
Expected prefix: **bc1abd**

---

## Current Code Behavior

In `supabase/functions/make-server-8061e72e/index.ts`, the callback uses:

- `DTTRACKER_CALLBACK_URL` if set  
  otherwise  
- `DTTRACKER_API_URL + /creator-quote-callback`

Auth headers sent:
```
Authorization: Bearer <DTTRACKER_API_KEY or SYNC_API_KEY>
apikey: <same value>
X-Source: dobble-tap
```

So the **key in secrets must match DTTracker’s SYNC_API_KEY**.

---

## DB Checks

### Dobbletap
```sql
select id, status, quoted_amount, response_message, responded_at
from creator_request_items
where id = '<REQUEST_ITEM_ID>';
```

### DTTracker
```sql
select id, quote_received, quoted_amount, quote_status, creator_response_message
from creator_requests
where id = '<DTTRACKER_REQUEST_ID>';
```

---

## Next Step (Blocking)

✅ **Fix Dobbletap secrets to match DTTracker SYNC_API_KEY**  
✅ Redeploy function  
✅ Re-test quote response

Once keys match, 401 should disappear and DTTracker DB will update.

