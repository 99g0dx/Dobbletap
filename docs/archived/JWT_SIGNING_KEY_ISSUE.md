# JWT Signing Key Issue - IDENTIFIED

## Problem Summary

Creators cannot submit quotes due to 401 "Invalid JWT" errors from Supabase Edge Functions.

## Root Cause Identified

The Supabase project's JWT signing keys changed from **HS256 to ES256**, but the Edge Function only accepts **HS256** tokens:

**Current State:**
- ✅ **Anon Key**: HS256 (Legacy format) → WORKS
- ❌ **User JWTs**: ES256 (Current key: `c99a0fb8-cce6-45e0-b15f-c341ab8d5e99`) → FAILS

**JWT Signing Keys (Dashboard):**
```
Current key:  c99a0fb8... | ECC (P-256) = ES256
Previous key: 87c438fc... | Legacy HS256 (Shared Secret)
```

## Why This Happens

When Supabase rotated from HS256 to ES256 signing keys, the Edge Runtime's JWT validation didn't automatically update to accept ES256 tokens. The platform is rejecting user JWTs at the Edge Runtime level (before function code executes), indicated by:
- `execution_id: null` in logs (function never runs)
- Error: `{"code":401,"message":"Invalid JWT"}`

## Solution Options

### Option 1: Rotate Back to HS256 (RECOMMENDED - Quick Fix)

1. Go to: https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/settings/auth
2. Scroll to **"JWT Signing Keys"**
3. Click **"Create Standby Key"**
4. Select **"HS256 (Shared Secret)"** algorithm
5. Click **"Promote to Current"**
6. Wait 2-3 minutes for propagation
7. Have all users refresh their browser (new tokens will be HS256)

**Pros:** Immediate fix, no deployment needed
**Cons:** HS256 is less secure than ES256

### Option 2: Fix ES256 Support (Better Long-term)

This requires a Supabase support ticket as the Edge Runtime platform-level JWT validation is blocking ES256 tokens even after function redeployment.

**What to report:**
- Edge Functions not accepting ES256 JWTs from current signing key
- Only accepts HS256 (legacy) tokens
- Function redeployment didn't help
- Project ID: `qetwrowpllnkucyxoojp`
- Function: `make-server-8061e72e`

### Option 3: Temporary Workaround (If desperate)

Modify frontend to use anon key as Authorization header and pass user context differently:

```typescript
// NOT RECOMMENDED - bypasses proper auth
const response = await fetch(url, {
  headers: {
    'Authorization': `Bearer ${ANON_KEY}`, // Use anon key instead of user JWT
    'X-User-ID': userId, // Pass user ID separately
  }
});
```

Then validate user in Edge Function code manually. **This is a security risk** and should only be temporary.

## What We Tried

1. ✅ Fixed VITE_SUPABASE_ANON_KEY (was placeholder, now correct JWT)
2. ✅ Added `apikey` header to requests
3. ✅ Used `supabase.functions.invoke()` instead of raw fetch
4. ✅ Refreshed user sessions
5. ✅ Redeployed Edge Function
6. ❌ Still failing (platform-level issue)

## Files Modified

- [.env:2](.env#L2) - Fixed VITE_SUPABASE_ANON_KEY
- [src/app/components/creator-request-modal.tsx](src/app/components/creator-request-modal.tsx) - Added apikey header, switched to functions.invoke()

## Evidence

**Working request (anon key):**
```bash
curl 'https://.../health' \
  -H 'Authorization: Bearer <HS256_ANON_KEY>' \
  -H 'apikey: <HS256_ANON_KEY>'
# → 200 OK
```

**Failing request (user JWT):**
```bash
curl 'https://.../creator-requests/.../respond' \
  -H 'Authorization: Bearer <ES256_USER_JWT>' \
  -H 'apikey: <HS256_ANON_KEY>'
# → 401 Invalid JWT
```

## Recommended Action

**Use Option 1** (rotate to HS256) to unblock creators immediately. Then open a Supabase support ticket for proper ES256 support (Option 2) as a long-term fix.

---

**Last Updated:** 2026-02-08
**Status:** Identified, awaiting key rotation or Supabase support
