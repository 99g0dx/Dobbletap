# Fix: JWT Authentication in Edge Function

## Issue
Getting "Invalid JWT" error when submitting creator quotes.

## Root Cause
The Edge Function's `verifyAuth` function was using the SERVICE_ROLE_KEY client to verify user JWTs, which doesn't work correctly in Supabase Edge Functions.

## Solution Applied
Updated the `verifyAuth` function in [supabase/functions/make-server-8061e72e/index.ts:73](supabase/functions/make-server-8061e72e/index.ts#L73) to use the correct pattern:

### Before
```typescript
async function verifyAuth(authHeader: string | null) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}
```

### After
```typescript
async function verifyAuth(authHeader: string | null) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;

  // Create a client with the user's JWT for proper validation
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: {
        headers: { Authorization: authHeader },
      },
    }
  );

  const {
    data: { user },
    error,
  } = await userClient.auth.getUser();
  if (error || !user) return null;
  return user;
}
```

## Why This Works
1. Creates a new Supabase client instance with the ANON_KEY (not SERVICE_ROLE_KEY)
2. Passes the Authorization header from the request to the client
3. Calls `auth.getUser()` without parameters, letting Supabase validate the JWT properly
4. This is the recommended pattern from Supabase's official documentation

## Deployment Steps

### 1. Set Environment Variable (if needed)
The Edge Function needs the `SUPABASE_ANON_KEY` environment variable. This should already be available, but if not:

```bash
# Get your anon key from Supabase dashboard
# Settings > API > Project API keys > anon public

# Set it as a secret for the Edge Function
npx supabase secrets set SUPABASE_ANON_KEY="your-anon-key-here"
```

Or you can get it from your `.env` file:
```bash
VITE_SUPABASE_ANON_KEY=sb_publishable_N63UFkKNIVrJS2aOF5YqQQ_rwmTlZWg
```

### 2. Deploy the Edge Function

```bash
# Deploy the updated Edge Function
npx supabase functions deploy make-server-8061e72e
```

Or if you're using the Supabase CLI:
```bash
supabase functions deploy make-server-8061e72e
```

### 3. Verify the Fix

1. **Test locally** (if you have Supabase CLI):
   ```bash
   npx supabase functions serve make-server-8061e72e
   ```

2. **Test in production**:
   - Log in to the app as a creator
   - Navigate to "Requests"
   - Click on a pending request
   - Submit a quote
   - ✅ Should succeed without "Invalid JWT" error

## Alternative: Quick Deploy via Supabase Dashboard

If you don't have the Supabase CLI set up:

1. Go to Supabase Dashboard → Edge Functions
2. Find `make-server-8061e72e`
3. Click "Deploy" or update the function code manually
4. Make sure `SUPABASE_ANON_KEY` is set in the function's secrets

## Verification

After deployment, test the quote submission:

```bash
# Create a test request (using your test script)
# Then submit a quote through the UI

# You should see in the browser network tab:
# Status: 200 OK
# Response: {"success": true, "message": "Response sent successfully", ...}
```

## Notes

- The TypeScript errors in the IDE (`Cannot find name 'Deno'`) are just editor warnings - Deno is globally available in the Edge Function runtime
- `SUPABASE_ANON_KEY` is typically auto-injected by Supabase, but if you get an error about it, set it manually as shown above
- This fix affects ALL authentication in the Edge Function, not just quote submissions

## Testing Checklist

- [ ] Edge Function deployed successfully
- [ ] SUPABASE_ANON_KEY is set (if needed)
- [ ] Creator can submit quotes without "Invalid JWT" error
- [ ] Creator can decline requests
- [ ] Other Edge Function endpoints still work (admin, webhooks, etc.)

## Rollback

If this causes issues, revert the change:

```typescript
// Rollback to previous version
async function verifyAuth(authHeader: string | null) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}
```

Then redeploy.
