-- Campaign type and type-specific columns (request | sm_panel | contest).
-- Request: existing compensation (fixed rate NGN).
-- SM panel: activity type; pricing from creator packages by follower range.
-- Contest: prize pool NGN, platform fee %, end date, rules (hashtags optional), tiers in contest_rules.

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS campaign_type TEXT
    CHECK (campaign_type IN ('request', 'sm_panel', 'contest'))
    DEFAULT 'request',
  ADD COLUMN IF NOT EXISTS sm_panel_activity_type TEXT
    CHECK (sm_panel_activity_type IS NULL OR sm_panel_activity_type IN (
      'like', 'comment', 'share', 'repost', 'instagram_reel', 'tiktok_video', 'instagram_story', 'tiktok_story'
    )),
  ADD COLUMN IF NOT EXISTS prize_pool_total NUMERIC,
  ADD COLUMN IF NOT EXISTS contest_platform_fee_percent NUMERIC DEFAULT 20,
  ADD COLUMN IF NOT EXISTS contest_end_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS contest_rules JSONB;

COMMENT ON COLUMN campaigns.campaign_type IS 'request: invite-only, fixed rate. sm_panel: microtasks, tier pay from packages. contest: open, prize pool, winners-only.';
COMMENT ON COLUMN campaigns.sm_panel_activity_type IS 'SMM activity for sm_panel campaigns; pricing from creator packages.';
COMMENT ON COLUMN campaigns.prize_pool_total IS 'Total prize pool (NGN) for contest campaigns.';
COMMENT ON COLUMN campaigns.contest_platform_fee_percent IS 'Platform fee % (e.g. 20) applied to prize pool for contests.';
COMMENT ON COLUMN campaigns.contest_end_at IS 'Contest submission/ranking cutoff; used for leaderboard and winner selection.';
COMMENT ON COLUMN campaigns.contest_rules IS 'Contest rules: platform, duration_days, must_use_sound, hashtags_optional, suggested_hashtags, tiers (rankStart, rankEnd, amountNgn).';

CREATE INDEX IF NOT EXISTS idx_campaigns_campaign_type ON campaigns(campaign_type);
CREATE INDEX IF NOT EXISTS idx_campaigns_contest_end_at ON campaigns(contest_end_at) WHERE campaign_type = 'contest';
