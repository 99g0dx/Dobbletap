# GitHub Actions Secrets Setup

To enable the automatic sync queue processing, you need to set up GitHub repository secrets.

## Required Secrets

### 1. CRON_SECRET

This secret is used to authenticate the GitHub Actions cron job when calling the sync queue endpoint.

**Get the value:**
```bash
# The CRON_SECRET is already set in Supabase
supabase secrets list --project-ref qetwrowpllnkucyxoojp | grep CRON_SECRET
```

**Set in GitHub:**
1. Go to your repository: `https://github.com/YOUR_ORG/Dobbletap`
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Name: `CRON_SECRET`
5. Value: Copy the CRON_SECRET value from Supabase
6. Click **Add secret**

### 2. SUPABASE_PROJECT_REF

This is your Supabase project reference ID.

**Value:** `qetwrowpllnkucyxoojp`

**Set in GitHub:**
1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Name: `SUPABASE_PROJECT_REF`
4. Value: `qetwrowpllnkucyxoojp`
5. Click **Add secret**

## Verification

After setting up the secrets, the GitHub Actions workflow will run automatically every 5 minutes.

**Check if it's working:**
1. Go to: `https://github.com/YOUR_ORG/Dobbletap/actions`
2. Look for: **"Process DTTracker Sync Queue"** workflow
3. It should show green checkmarks ✅
4. Click on a recent run to see the logs

**Expected output:**
```
HTTP Status: 200
{"processed":0,"failed":0,"skipped":0}
```

## Manual Trigger

You can manually trigger the workflow to test it:

1. Go to: `https://github.com/YOUR_ORG/Dobbletap/actions`
2. Click: **Process DTTracker Sync Queue**
3. Click: **Run workflow** → **Run workflow**

## Troubleshooting

### Workflow shows 401 Unauthorized
- **Problem**: CRON_SECRET is wrong or not set
- **Solution**: Verify the secret matches the Supabase CRON_SECRET

### Workflow shows 404 Not Found
- **Problem**: SUPABASE_PROJECT_REF is wrong
- **Solution**: Verify it's set to `qetwrowpllnkucyxoojp`

### Workflow doesn't run
- **Problem**: Workflow is disabled
- **Solution**: Go to Actions tab and enable the workflow

## Alternative: Get CRON_SECRET Directly

If you don't have CLI access:

1. Go to Supabase Dashboard
2. Select project: `qetwrowpllnkucyxoojp`
3. Settings → Edge Functions → Manage secrets
4. Find: `CRON_SECRET`
5. Copy the value (it's hashed, but you can set a new one if needed)

## Setting a New CRON_SECRET

If needed, you can set a new one:

```bash
# Generate a random secret
NEW_SECRET=$(openssl rand -hex 32)

# Set in Supabase
supabase secrets set CRON_SECRET="$NEW_SECRET" --project-ref qetwrowpllnkucyxoojp

# Then set the same value in GitHub secrets
echo "Set this in GitHub: $NEW_SECRET"
```

---

Once both secrets are set, the sync queue will be processed automatically every 5 minutes! ✅
