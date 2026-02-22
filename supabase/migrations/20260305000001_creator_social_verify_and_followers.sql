-- Add verification and follower count to creator_social_accounts.
-- Verification: set when we successfully fetch profile/followers from platform API (confirms handle exists).
-- Follower count: stored after fetch so we can display and optionally sync to follower_range.

ALTER TABLE creator_social_accounts
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS follower_count INT,
  ADD COLUMN IF NOT EXISTS follower_count_updated_at TIMESTAMPTZ;

COMMENT ON COLUMN creator_social_accounts.verified_at IS 'Set when account was verified (e.g. successful API fetch for this handle).';
COMMENT ON COLUMN creator_social_accounts.follower_count IS 'Fetched follower count from platform API.';
COMMENT ON COLUMN creator_social_accounts.follower_count_updated_at IS 'When follower_count was last updated from platform.';

-- For OAuth "Connect account" flow: platform's user id (e.g. IG user_id, TikTok open_id)
ALTER TABLE creator_social_accounts
  ADD COLUMN IF NOT EXISTS platform_user_id TEXT;

COMMENT ON COLUMN creator_social_accounts.platform_user_id IS 'Platform user id from OAuth (e.g. Instagram user_id, TikTok open_id).';
