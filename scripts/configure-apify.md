# Apify Configuration Guide

Apify is used for scraping TikTok, Instagram, and YouTube posts to verify creator submissions.

## Step 1: Sign Up for Apify

1. Go to [apify.com](https://apify.com)
2. Sign up for an account (free tier available)
3. Verify your email

## Step 2: Get API Token

1. Go to Apify Dashboard
2. Navigate to **Settings** → **Integrations** → **API tokens**
3. Click **Create token**
4. Give it a name (e.g., "Dobble Tap Post Scraping")
5. Copy the token (starts with `apify_api_`)

⚠️ **Important**: Keep this token secret. If it's ever exposed, rotate it immediately.

## Step 3: Add Credits

1. Go to **Billing** in Apify Dashboard
2. Add credits to your account (minimum $5)
3. Credits are consumed per API call

**Pricing**: Check Apify pricing page for current rates. TikTok/Instagram scraping typically costs $0.01-0.05 per request.

## Step 4: Set Token in Edge Function

1. Go to Supabase Dashboard → **Edge Functions** → `make-server-8061e72e` → **Secrets**
2. Add secret:
   - **Name**: `APIFY_API_TOKEN`
   - **Value**: Your Apify API token

## Step 5: Verify Scraping Works

The edge function uses Apify actors for scraping. Verify the actors are available:

- **TikTok**: Uses Apify's TikTok scraper
- **Instagram**: Uses Apify's Instagram scraper
- **YouTube**: Uses Apify's YouTube scraper

These actors should be available by default. If not, search for them in Apify Store and add to your account.

## Step 6: Test Post Submission

1. In your app, accept a campaign
2. Submit a post URL (TikTok/Instagram/YouTube)
3. Check edge function logs for scraping status
4. Verify metrics are retrieved and stored

## Troubleshooting

### Scraping Fails

- Check Apify account has credits
- Verify API token is correct
- Check edge function logs for Apify API errors
- Verify post URL is valid and public

### High Costs

- Monitor Apify usage in Dashboard
- Consider caching scraped results
- Implement rate limiting if needed
- Review scraping frequency

### Actors Not Available

- Search Apify Store for alternative actors
- Contact Apify support if needed
- Consider alternative scraping services

## Alternative: Manual Proof Upload

If scraping fails, creators can upload manual proof:

- Screenshot of post metrics
- Video showing post performance
- Other verification methods

The app supports manual proof upload when scraping fails.

## Production Considerations

- [ ] Monitor Apify credit usage
- [ ] Set up alerts for low credits
- [ ] Consider caching scraped results
- [ ] Implement fallback to manual proof
- [ ] Review scraping costs regularly
