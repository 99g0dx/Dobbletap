-- Fix: DROP stale CHECK constraint and recreate with all allowed values including 'like'
-- The original migration used ADD COLUMN IF NOT EXISTS which skipped the CHECK
-- when the column already existed from an earlier migration.
ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS campaigns_sm_panel_activity_type_check;
ALTER TABLE campaigns ADD CONSTRAINT campaigns_sm_panel_activity_type_check
  CHECK (sm_panel_activity_type IS NULL OR sm_panel_activity_type IN (
    'like', 'comment', 'share', 'repost', 'instagram_reel', 'tiktok_video', 'instagram_story', 'tiktok_story'
  ));
