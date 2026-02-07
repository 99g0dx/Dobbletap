# Edge Function Secrets Template

Copy this template and fill in the values in Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets

## Required Secrets

```
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
PAYSTACK_SECRET_KEY=sk_test_xxxxx (or sk_live_xxxxx for production)
```

## Recommended Secrets

```
ADMIN_EMAIL=your-admin@email.com
FRONTEND_URL=https://yourdomain.com (or http://localhost:5173 for dev)
ADMIN_BAN_DURATION=876000h
CRON_SECRET=generate-random-string-here
APIFY_API_TOKEN=apify_api_xxxxx
```

## DTTracker Secrets (Set When Ready)

```
DTTRACKER_API_URL=https://api.dttracker.com (or your DTTracker API URL)
DTTRACKER_API_KEY=your-dttracker-api-key
DTTRACKER_WEBHOOK_SECRET=generate-random-string-here
```

## How to Get Values

### SUPABASE_URL

- Found in Supabase Dashboard → Project Settings → API → Project URL

### SUPABASE_SERVICE_ROLE_KEY

- Found in Supabase Dashboard → Project Settings → API → service_role key
- ⚠️ Keep this secret! Never expose in frontend code.

### PAYSTACK_SECRET_KEY

- Found in Paystack Dashboard → Settings → API Keys & Webhooks
- Use test key for development, live key for production

### ADMIN_EMAIL

- Email address of the admin user account
- Defaults to `solomonidrissu@gmail.com` if not set

### FRONTEND_URL

- Your production app URL (e.g., `https://dobbletap.com`)
- Or local dev URL (e.g., `http://localhost:5173`)

### ADMIN_BAN_DURATION

- Duration for Supabase Auth ban (e.g., `876000h` = 100 years)
- Format: number + unit (h = hours, d = days, etc.)

### CRON_SECRET

- Generate a random string (e.g., `openssl rand -hex 32`)
- Used to secure cron job endpoints

### APIFY_API_TOKEN

- Found in Apify Dashboard → Settings → Integrations → API tokens
- Required for post scraping (TikTok/Instagram)

### DTTRACKER_API_URL

- Base URL of your DTTracker API
- Example: `https://api.dttracker.com` or `https://dttracker.example.com/api`

### DTTRACKER_API_KEY

- API key from DTTracker for outbound sync
- Generated in DTTracker admin panel

### DTTRACKER_WEBHOOK_SECRET

- Generate a random string (e.g., `openssl rand -hex 32`)
- Must match the secret configured in DTTracker webhook settings

## Setting Secrets via CLI (Alternative)

```bash
# Set a secret
supabase secrets set SECRET_NAME=secret_value --project-ref your-project-ref

# Example
supabase secrets set PAYSTACK_SECRET_KEY=sk_test_xxxxx --project-ref xxxxx
```

## Verifying Secrets

After setting secrets, verify they're loaded by checking edge function logs or calling:

```
GET /sync/health
```

This endpoint returns `dttracker_configured: true/false` based on whether `DTTRACKER_API_URL` is set.
