# API Credentials Setup Guide

This guide explains how to configure real API credentials for platform integrations (TikTok, Instagram, YouTube).

## Current Status

✅ **Code Ready**: All platform APIs are implemented with graceful fallback to mock data
⚠️ **Credentials Needed**: Real API keys must be configured for production use

## Platform APIs Overview

The system currently supports:
- **TikTok Research API** - For fetching video details, sound metadata, hashtags
- **Instagram Graph API** - For fetching post captions, hashtags, engagement
- **YouTube Data API v3** - For fetching video details, descriptions, tags

All APIs fallback to mock data when credentials are not configured, so the system works without them (useful for development).

---

## 1. TikTok Research API

### What You Need
- TikTok Research API access (requires application approval)
- Client Key and Client Secret
- Access Token

### How to Get It
1. Apply for TikTok Research API access at https://developers.tiktok.com/
2. Create an app in the TikTok Developer Portal
3. Note down your:
   - `Client Key`
   - `Client Secret`
4. Generate an access token using OAuth flow

### Environment Variables to Set
```bash
TIKTOK_API_KEY=your_access_token_here
TIKTOK_CLIENT_KEY=your_client_key_here
TIKTOK_CLIENT_SECRET=your_client_secret_here
```

### Features Enabled
- ✅ Video sound/music verification
- ✅ Hashtag extraction from video descriptions
- ✅ Engagement metrics
- ✅ Video metadata

### API Limits
- Check your quota in the TikTok Developer Portal
- Implement caching if hitting rate limits (currently not cached)

---

## 2. Instagram Graph API

### What You Need
- Facebook App with Instagram Graph API access
- Long-lived User Access Token or App Access Token

### How to Get It
1. Create a Facebook App at https://developers.facebook.com/
2. Add Instagram Graph API to your app
3. Generate a long-lived access token:
   - Use the Graph API Explorer
   - Request permissions: `instagram_basic`, `instagram_manage_insights`
   - Exchange short-lived token for long-lived token (60 days)

### Environment Variables to Set
```bash
INSTAGRAM_ACCESS_TOKEN=your_long_lived_access_token_here
```

### Features Enabled
- ✅ Hashtag extraction from post captions
- ✅ Engagement metrics (likes, comments)
- ⚠️ Sound/audio metadata **NOT available** via Graph API

### Important Notes
- **Limitation**: Instagram Graph API does NOT expose audio/sound information for Reels
- For sound verification on Instagram Reels, you'll need:
  - Third-party scraping service (not recommended, violates ToS)
  - Manual admin review (current fallback)

### Token Refresh
Long-lived tokens expire after 60 days. You'll need to:
- Set up automatic token refresh
- Monitor token expiration in your app

---

## 3. YouTube Data API v3

### What You Need
- Google Cloud Project
- YouTube Data API v3 enabled
- API Key

### How to Get It
1. Go to Google Cloud Console: https://console.cloud.google.com/
2. Create a new project (or use existing)
3. Enable YouTube Data API v3:
   - Navigate to "APIs & Services" → "Library"
   - Search for "YouTube Data API v3"
   - Click "Enable"
4. Create credentials:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "API Key"
   - Copy the API key

### Environment Variables to Set
```bash
YOUTUBE_API_KEY=your_youtube_api_key_here
```

### Features Enabled
- ✅ Hashtag extraction from video descriptions
- ✅ Hashtag extraction from video tags
- ✅ Engagement metrics (views, likes, comments)
- ℹ️ YouTube doesn't have "sounds" like TikTok (N/A)

### API Quota
- Free quota: 10,000 units/day
- Each video fetch costs ~3 units
- Monitor usage in Google Cloud Console
- Upgrade to paid quota if needed

---

## How to Configure Environment Variables

### For Supabase Edge Functions (Recommended)

1. **Via Supabase Dashboard**:
   - Go to your Supabase project
   - Navigate to "Edge Functions" → "Secrets"
   - Add each environment variable:
     ```
     TIKTOK_API_KEY
     TIKTOK_CLIENT_KEY
     TIKTOK_CLIENT_SECRET
     INSTAGRAM_ACCESS_TOKEN
     YOUTUBE_API_KEY
     ```

2. **Via Supabase CLI**:
   ```bash
   # Set TikTok credentials
   supabase secrets set TIKTOK_API_KEY=your_token
   supabase secrets set TIKTOK_CLIENT_KEY=your_key
   supabase secrets set TIKTOK_CLIENT_SECRET=your_secret

   # Set Instagram credential
   supabase secrets set INSTAGRAM_ACCESS_TOKEN=your_token

   # Set YouTube credential
   supabase secrets set YOUTUBE_API_KEY=your_key
   ```

3. **Deploy Edge Functions** (if needed):
   ```bash
   supabase functions deploy make-server-8061e72e
   ```

---

## Testing Your Setup

### 1. Check API Configuration

After setting environment variables, test each platform:

**TikTok Test**:
- Submit a contest entry with a TikTok URL
- Check Edge Function logs for `[TikTok]` messages
- Should see real sound ID instead of `sound_*_mock`

**Instagram Test**:
- Submit a contest entry with Instagram URL
- Check logs for `[Instagram]` messages
- Should see real hashtags extracted from caption

**YouTube Test**:
- Submit a contest entry with YouTube URL
- Check logs for `[YouTube]` messages
- Should see real video metadata

### 2. View Logs

```bash
# Watch Edge Function logs in real-time
supabase functions logs make-server-8061e72e --follow
```

Look for these messages:
- ✅ `[TikTok] API key not configured, using mock data` → **Not configured**
- ✅ `[TikTok] API fetch failed` → **Configured but error**
- ✅ No warnings → **Working correctly**

### 3. Verification Results

Check the admin panel:
- Go to Contest Review or SM Panel Review
- Click "Details" on any entry
- View verification results:
  - Sound verification should show real sound IDs
  - Hashtag compliance should show real hashtags from post
  - No "mock" data in results

---

## Fallback Behavior

When credentials are NOT configured:

| Platform | Fallback Behavior |
|----------|-------------------|
| TikTok | Returns mock sound ID: `sound_{postId}_mock` |
| Instagram | Returns mock sound ID: `sound_{postId}_mock` |
| YouTube | Returns empty sound fields (N/A for YouTube) |

**This means the system works without credentials**, but:
- ❌ Cannot verify sounds are actually used
- ❌ Cannot extract real hashtags for compliance
- ✅ Manual admin review still works (recommended workflow)

---

## Costs

| Platform | Free Tier | Cost After Free Tier |
|----------|-----------|---------------------|
| TikTok Research API | Contact TikTok | Contact TikTok for enterprise pricing |
| Instagram Graph API | Free (rate limited) | Free, but requires active Facebook App |
| YouTube Data API v3 | 10,000 units/day | $0 up to 1M units/day, then contact Google |

**Recommendation**: Start with free tiers, monitor usage, upgrade when needed.

---

## Security Best Practices

1. **Never commit credentials to git**
   - Use environment variables only
   - Add `.env` to `.gitignore`

2. **Rotate tokens regularly**
   - TikTok: Generate new access tokens periodically
   - Instagram: Refresh long-lived tokens before expiry
   - YouTube: Rotate API keys if compromised

3. **Monitor API usage**
   - Set up alerts for quota limits
   - Log API errors for debugging
   - Cache responses when possible (future enhancement)

4. **Restrict API key permissions**
   - TikTok: Only request Research API access
   - Instagram: Minimum required permissions
   - YouTube: Restrict API key to your domain (optional)

---

## Troubleshooting

### "API key not configured" warnings

**Solution**: Set the environment variable in Supabase Edge Functions secrets

### "API fetch failed" errors

**Possible causes**:
1. Invalid or expired credentials
2. API quota exceeded
3. Network/firewall issues
4. Invalid post URL format

**Check**:
- Verify credentials in Supabase Dashboard
- Check API quota in platform dashboards
- Test API directly with curl/Postman

### Instagram sound verification always fails

**This is expected**: Instagram Graph API doesn't provide audio metadata. Use manual review for Reels sound verification.

### YouTube showing no hashtags

**Check**:
1. Are hashtags in video description? (not just tags)
2. Do they start with `#`?
3. Check Edge Function logs for extraction results

---

## Next Steps

After configuring API credentials:

1. ✅ Test with real campaign submissions
2. ✅ Monitor verification accuracy in admin panels
3. ✅ Set up automated token refresh (Instagram)
4. ✅ Implement caching if hitting rate limits
5. ✅ Configure alerts for API failures

---

## Support

If you encounter issues:
1. Check Supabase Edge Function logs
2. Verify credentials in platform dashboards
3. Test API endpoints directly
4. Contact platform support if API is down

**Remember**: The system works with manual admin review even without API credentials. Real APIs enhance automation but aren't strictly required.
