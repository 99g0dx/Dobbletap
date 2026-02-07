# Quick Start Guide

Get Dobble Tap up and running in 10 steps.

## Prerequisites

- Supabase account
- Supabase CLI installed (`npm install -g supabase`)
- Paystack account (for payments)
- Node.js and npm installed

## Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Verify Setup

```bash
./scripts/verify-setup.sh
```

### 3. Run Migrations

```bash
# Login to Supabase
supabase login

# Link your project
supabase link --project-ref <your-project-ref>

# Push migrations
supabase db push
```

Or use the helper script:

```bash
./scripts/setup-migrations.sh
```

### 4. Create Storage Bucket

1. Go to Supabase Dashboard → Storage
2. Create bucket named `proofs`
3. Run `scripts/create-storage-bucket.sql` in SQL Editor

### 5. Deploy Edge Function

```bash
./scripts/deploy-edge-function.sh
```

Or manually:

```bash
supabase functions deploy make-server-8061e72e --no-verify-jwt
```

**Note:** After deployment, see `DEPLOYMENT_GUIDE.md` for:
- Setting up DTTracker sync secrets
- Configuring sync queue cron job
- Testing sync endpoints

### 6. Set Edge Function Secrets

Go to Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets

Set these required secrets:

- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - From Project Settings → API
- `PAYSTACK_SECRET_KEY` - Your Paystack secret key

See `scripts/edge-function-secrets-template.md` for all secrets.

### 7. Configure Frontend Environment

Create `.env` file:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 8. Configure Paystack Webhook

1. Go to Paystack Dashboard → Settings → Webhooks
2. Add webhook URL:
   ```
   https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook
   ```
3. Select events: `transfer.success`, `transfer.failed`, `transfer.reversed`

See `scripts/configure-paystack.md` for detailed guide.

### 9. (Optional) Configure Apify

1. Sign up at [apify.com](https://apify.com)
2. Get API token
3. Set `APIFY_API_TOKEN` in edge function secrets

See `scripts/configure-apify.md` for detailed guide.

### 10. Test the App

```bash
npm run dev
```

Open http://localhost:5173 and test:

- Sign up / Login
- Admin dashboard (if admin user)
- Creator workflow

## Next Steps

- See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for DTTracker sync deployment
- See [CRON_SETUP_QUICK_REF.md](CRON_SETUP_QUICK_REF.md) for quick cron setup
- See [SETUP_GUIDE.md](SETUP_GUIDE.md) for detailed setup instructions
- See [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) for comprehensive checklist
- See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for production readiness

## Getting Help

- Check [README.md](README.md) for detailed documentation
- Review edge function logs in Supabase Dashboard
- Check browser console for frontend errors
- Verify all environment variables are set

## Common Issues

### Migrations Fail

- Verify Supabase CLI is up to date
- Check you're logged in: `supabase login`
- Verify project is linked: `supabase link --project-ref <ref>`

### Edge Function Not Deploying

- Check you're in project root directory
- Verify function directory exists
- Check Supabase CLI version: `supabase --version`

### Admin Dashboard Not Working

- Verify admin migrations are run
- Check `ADMIN_EMAIL` is set in secrets
- Verify logged-in user email matches `ADMIN_EMAIL`
