# Creator Sync - Database Field Mapping

**Purpose**: Documents how Dobbletap creator data maps to DTTracker's creators table.

---

## Database Schema Comparison

### Dobbletap Tables

#### 1. `creators` table
```sql
CREATE TABLE creators (
  creator_id UUID PRIMARY KEY,           -- User ID (references auth.users)
  wallet_id UUID,
  display_name TEXT,                     -- Creator's display name
  niche TEXT,                            -- Primary niche/category
  base_rate NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'NGN',
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

#### 2. `creator_social_accounts` table
```sql
CREATE TABLE creator_social_accounts (
  id UUID PRIMARY KEY,
  creator_id UUID,                       -- FK to creators
  platform TEXT,                         -- instagram, tiktok, youtube, twitter, website
  handle TEXT,                           -- Social media handle
  follower_range TEXT,                   -- e.g., "10k-50k", "50k-100k"
  updated_at TIMESTAMPTZ,
  UNIQUE(creator_id, platform)
);
```

#### 3. `profiles` table (auth.users data)
```sql
-- Supabase auth/profiles
user_id UUID PRIMARY KEY,
email TEXT,
phone TEXT,
full_name TEXT
```

#### 4. `creator_profiles` table
```sql
CREATE TABLE creator_profiles (
  user_id UUID PRIMARY KEY,
  bio TEXT,                              -- Creator bio
  location TEXT,                         -- e.g., "Lagos, Nigeria"
  niches TEXT[],                         -- Array of categories
  -- other fields...
);
```

---

### DTTracker `creators` Table (Expected Format)

According to the handoff document, DTTracker expects:

```json
{
  "id": "creator-uuid-from-dobbletap",              // Dobbletap creator_id
  "handle": "@username",                            // Social handle with @
  "platform": "tiktok|instagram|youtube",           // Platform name
  "followerCount": 125000,                          // Numeric follower count
  "verificationStatus": "verified|pending|unverified",
  "engagementRate": 4.5,                            // Optional: percentage
  "categories": ["beauty", "lifestyle"],            // Array of niches
  "profileUrl": "https://tiktok.com/@username",     // Optional: profile link
  "email": "creator@example.com",                   // Optional
  "phone": "08012345678",                           // Optional
  "location": "Lagos, Nigeria",                     // Optional
  "bio": "Content creator | Beauty & Lifestyle",    // Optional
  "isActive": true,                                 // Optional
  "lastActiveAt": "2026-02-07T18:00:00Z"            // Optional
}
```

**DTTracker stores as**:
```sql
-- DTTracker's creators table (simplified)
CREATE TABLE creators (
  id UUID PRIMARY KEY,                   -- DTTracker's internal ID
  dobble_tap_creator_id UUID,            -- References Dobbletap creator_id
  handle TEXT,
  platform TEXT,
  follower_count INTEGER,
  engagement_rate NUMERIC,
  verification_status TEXT,
  categories TEXT[],
  profile_url TEXT,
  email TEXT,
  phone TEXT,
  location TEXT,
  bio TEXT,
  is_active BOOLEAN,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

---

## Current Implementation Mapping

### Data Flow

1. **Fetch Dobbletap Data** (per social account):
   ```typescript
   // Get creator social accounts
   SELECT creator_id, platform, handle, follower_range
   FROM creator_social_accounts
   WHERE platform IN ('instagram', 'tiktok', 'youtube')

   // Get creator details
   SELECT creator_id, display_name, niche FROM creators

   // Get profile info
   SELECT user_id, email, phone, full_name FROM profiles

   // Get creator profile
   SELECT user_id, bio, location, niches FROM creator_profiles
   ```

2. **Transform Data**:
   ```typescript
   {
     id: creator_id,                                    // ✅ UUID from Dobbletap
     handle: handle.startsWith('@') ? handle : `@${handle}`,  // ✅ Ensure @ prefix
     platform: platform,                                // ✅ Direct mapping
     follower_count: parseFollowerRange(follower_range), // ✅ Convert "10k-50k" → 50000
     email: profiles.email,                             // ✅ Optional
     phone: profiles.phone,                             // ✅ Optional
     location: creator_profiles.location,               // ✅ Optional
     bio: creator_profiles.bio,                         // ✅ Optional
     categories: [...creator_profiles.niches, creators.niche], // ✅ Combined array
     verificationStatus: "pending",                     // ⚠️ Hardcoded (TODO: add verification table)
   }
   ```

3. **Send to DTTracker**:
   ```typescript
   POST /creator-sync-from-dobbletap
   {
     "eventType": "creator_sync",
     "timestamp": "2026-02-07T18:30:00Z",
     "creators": [ /* array of transformed creators */ ]
   }
   ```

---

## Field Mapping Details

| DTTracker Field | Dobbletap Source | Transformation | Status |
|-----------------|------------------|----------------|--------|
| `id` | `creators.creator_id` | Direct UUID | ✅ Mapped |
| `handle` | `creator_social_accounts.handle` | Add @ prefix if missing | ✅ Mapped |
| `platform` | `creator_social_accounts.platform` | Direct (tiktok, instagram, youtube) | ✅ Mapped |
| `followerCount` | `creator_social_accounts.follower_range` | Parse range → number | ✅ Mapped |
| `email` | `profiles.email` | Direct | ✅ Mapped |
| `phone` | `profiles.phone` | Direct | ✅ Mapped |
| `location` | `creator_profiles.location` | Direct | ✅ Mapped |
| `bio` | `creator_profiles.bio` | Direct | ✅ Mapped |
| `categories` | `creator_profiles.niches[]` + `creators.niche` | Merge arrays | ✅ Mapped |
| `verificationStatus` | _Not stored_ | Hardcoded "pending" | ⚠️ TODO |
| `engagementRate` | _Not stored_ | Not sent (optional) | ⚠️ Missing |
| `profileUrl` | _Not stored_ | Not sent (optional) | ⚠️ Missing |
| `isActive` | _Not stored_ | Not sent (optional) | ⚠️ Missing |
| `lastActiveAt` | _Not stored_ | Not sent (optional) | ⚠️ Missing |

---

## Follower Range Conversion

**Function**: `parseFollowerRangeToNumber(followerRange: string)`

Converts Dobbletap's follower range strings to numeric counts for DTTracker:

| Dobbletap Range | Numeric Value | Logic |
|-----------------|---------------|-------|
| `"<1k"` | 500 | Midpoint of 0-1k |
| `"1k-5k"` | 5000 | Upper bound |
| `"5k-10k"` | 10000 | Upper bound |
| `"10k-50k"` | 50000 | Upper bound |
| `"50k-100k"` | 100000 | Upper bound |
| `"100k-500k"` | 500000 | Upper bound |
| `"500k-1m"` | 1000000 | Upper bound |
| `"1m+"` | 1000000 | Conservative estimate |
| `null` or empty | 0 | Default |

**Implementation**:
```typescript
function parseFollowerRangeToNumber(range?: string): number {
  if (!range) return 0;
  const r = range.toLowerCase().trim();
  if (r.includes('<1k')) return 500;
  if (r.includes('1k-5k')) return 5000;
  if (r.includes('5k-10k')) return 10000;
  if (r.includes('10k-50k')) return 50000;
  if (r.includes('50k-100k')) return 100000;
  if (r.includes('100k-500k')) return 500000;
  if (r.includes('500k-1m')) return 1000000;
  if (r.includes('1m+')) return 1000000;
  return 0;
}
```

---

## One Creator = Multiple Records

**Important**: Each creator with multiple social platforms creates multiple records in DTTracker.

**Example**:
- Creator ID: `abc-123-def-456`
- Has TikTok (@username1) and Instagram (@username2)

**Sends 2 records to DTTracker**:
```json
[
  {
    "id": "abc-123-def-456",
    "handle": "@username1",
    "platform": "tiktok",
    "followerCount": 50000,
    ...
  },
  {
    "id": "abc-123-def-456",  // Same creator_id
    "handle": "@username2",
    "platform": "instagram",
    "followerCount": 30000,
    ...
  }
]
```

DTTracker's unique constraint: `(dobble_tap_creator_id, platform)`

---

## Missing Fields (Optional Enhancements)

These fields could be added to improve the integration:

### 1. Verification Status
**Current**: Hardcoded as "pending"
**Enhancement**: Add verification tracking
```sql
ALTER TABLE creators ADD COLUMN verification_status TEXT DEFAULT 'pending';
ALTER TABLE creators ADD COLUMN verified_at TIMESTAMPTZ;
```

### 2. Engagement Rate
**Current**: Not tracked
**Enhancement**: Calculate from campaign performance
```sql
ALTER TABLE creator_social_accounts ADD COLUMN engagement_rate NUMERIC;
```

### 3. Profile URL
**Current**: Not stored
**Enhancement**: Construct from platform + handle
```typescript
const profileUrl = platform === 'tiktok'
  ? `https://tiktok.com/${handle}`
  : platform === 'instagram'
  ? `https://instagram.com/${handle.replace('@', '')}`
  : null;
```

### 4. Activity Tracking
**Current**: Not tracked
**Enhancement**: Track last login
```sql
ALTER TABLE profiles ADD COLUMN last_active_at TIMESTAMPTZ;
-- Update via auth trigger
```

---

## Batch Processing

**Batch Size**: 100 creators per API call
**Why**: Prevents payload size limits and timeout issues

**Flow**:
1. Fetch social accounts (up to 100 creators)
2. Enrich with creator/profile data
3. Transform to DTTracker format
4. Send batch to `/creator-sync-from-dobbletap`
5. Repeat for next batch if needed

---

## Testing

### Test Single Creator
```bash
./scripts/test-creator-sync.sh <creator-uuid>
```

### Test Bulk Sync
```bash
export SUPABASE_SERVICE_ROLE_KEY="your-key"
./scripts/bulk-sync-all-creators.sh
```

### Verify in DTTracker
```sql
-- Check synced creators
SELECT
  id,
  dobble_tap_creator_id,
  handle,
  platform,
  follower_count,
  categories,
  location,
  created_at
FROM creators
WHERE dobble_tap_creator_id IS NOT NULL
ORDER BY created_at DESC
LIMIT 20;

-- Count by platform
SELECT
  platform,
  COUNT(*) as total,
  AVG(follower_count) as avg_followers
FROM creators
WHERE dobble_tap_creator_id IS NOT NULL
GROUP BY platform;
```

---

## Sync Strategies

### 1. Initial Bulk Sync (One-Time)
```bash
# Sync all existing creators
./scripts/bulk-sync-all-creators.sh
```

### 2. Real-Time Sync (On Profile Update)
Add database trigger:
```sql
CREATE OR REPLACE FUNCTION sync_creator_to_dttracker()
RETURNS TRIGGER AS $$
BEGIN
  -- Queue sync when creator social account changes
  INSERT INTO dobble_tap_sync_queue (
    entity_type,
    entity_id,
    event_type,
    payload
  ) VALUES (
    'creator',
    NEW.creator_id,
    'creator_sync',
    jsonb_build_object('creatorIds', jsonb_build_array(NEW.creator_id))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER creator_social_sync_trigger
AFTER INSERT OR UPDATE ON creator_social_accounts
FOR EACH ROW
EXECUTE FUNCTION sync_creator_to_dttracker();
```

### 3. Scheduled Daily Sync (Backup)
GitHub Actions cron:
```yaml
- name: Sync Updated Creators
  run: |
    curl -X POST \
      https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/sync/creator-sync \
      -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
      -H "Content-Type: application/json" \
      -d '{}'
```

---

## Summary

✅ **Already Implemented**:
- Endpoint: `POST /sync/creator-sync`
- Data fetching from 4 tables
- Field transformation
- Batch processing (100 per request)
- Follower range → number conversion

⏳ **Pending**:
- Database trigger for real-time sync
- Daily cron job for backup sync
- Verification status tracking
- Engagement rate calculation

🧪 **Ready to Test**:
- Test scripts created
- Bulk sync script ready
- Field mapping documented

---

**Next Steps**: Run bulk sync to populate DTTracker with all existing creators! 🚀
