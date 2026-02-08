# How to Get Your Supabase Service Role Key

The bulk sync script needs the **service_role** key (NOT the anon key).

## Step 1: Get the Key from Supabase Dashboard

### Option A: Via Dashboard (Easiest)

1. Go to: https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/settings/api
2. Scroll to **Project API keys**
3. Find the row that says **`service_role` secret**
4. Click the eye icon 👁️ to reveal it
5. Click **Copy** to copy the full key

### Option B: Via Supabase CLI

```bash
# Login if needed
supabase login

# Get secrets (requires project access)
supabase secrets list --project-ref qetwrowpllnkucyxoojp
```

## Step 2: Set the Environment Variable

### Temporary (Current Terminal Session)

```bash
# Paste your key after the =
export SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTczNzE0ODQ2MywiZXhwIjoyMDUyNzI0NDYzfQ.YOUR_ACTUAL_KEY_HERE"

# Verify it's set
echo $SUPABASE_SERVICE_ROLE_KEY
```

### Permanent (Add to Shell Profile)

```bash
# For bash
echo 'export SUPABASE_SERVICE_ROLE_KEY="your-key-here"' >> ~/.bashrc
source ~/.bashrc

# For zsh (macOS default)
echo 'export SUPABASE_SERVICE_ROLE_KEY="your-key-here"' >> ~/.zshrc
source ~/.zshrc
```

## Step 3: Verify the Key Works

```bash
# Test with a simple API call
curl -X GET \
  "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creators?limit=1" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"

# Should return JSON data, not 401 error
```

## Step 4: Re-run the Sync

```bash
./scripts/bulk-sync-all-creators.sh
```

---

## Troubleshooting

### Still Getting 401 Error?

**Check 1**: Is it the **service_role** key or **anon** key?
- ✅ Correct: Starts with `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSI...`
- ❌ Wrong: If it says `"role":"anon"` instead of `"role":"service_role"`

**Check 2**: Decode your JWT to verify it's service_role
```bash
# Copy your key and paste it at: https://jwt.io
# Look for: "role": "service_role"
```

**Check 3**: Make sure there are no extra quotes or spaces
```bash
# Bad (extra quotes):
export SUPABASE_SERVICE_ROLE_KEY='"eyJhbG..."'

# Good (no extra quotes):
export SUPABASE_SERVICE_ROLE_KEY="eyJhbG..."
```

### Key is Expired?

If the JWT shows an `exp` (expiration) timestamp in the past:
1. Go to Supabase Dashboard → Settings → API
2. Click "Reset service_role key"
3. Copy the new key
4. Update your environment variable

---

## Security Warning ⚠️

The **service_role** key has FULL ACCESS to your database:
- ✅ DO: Keep it secret
- ✅ DO: Only use on server-side or in scripts
- ✅ DO: Add to `.gitignore` if storing in .env file
- ❌ DON'T: Commit to source control
- ❌ DON'T: Expose in client-side code
- ❌ DON'T: Share publicly

---

## Quick Reference

| Key Type | Purpose | Where to Use |
|----------|---------|--------------|
| `anon` | Public access | Client-side apps (limited permissions) |
| `service_role` | Full admin access | Server-side scripts, edge functions |

You need **service_role** for the creator sync script.
