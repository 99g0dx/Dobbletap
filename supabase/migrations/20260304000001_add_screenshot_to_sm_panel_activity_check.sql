-- Add 'screenshot' to the allowed sm_panel_activity_type values.
-- getDobbleTapActivityType() defaults to 'screenshot' when no task_type is provided,
-- which is a valid SM panel activity (proof-of-task screenshots).
ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS campaigns_sm_panel_activity_type_check;
ALTER TABLE campaigns ADD CONSTRAINT campaigns_sm_panel_activity_type_check
  CHECK (sm_panel_activity_type IS NULL OR sm_panel_activity_type IN (
    'like', 'comment', 'share', 'repost', 'screenshot',
    'instagram_reel', 'tiktok_video', 'instagram_story', 'tiktok_story'
  ));
