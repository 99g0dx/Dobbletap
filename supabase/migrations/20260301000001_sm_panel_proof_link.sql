-- SM Panel: allow story/link proof in addition to screenshot.
-- Story posts can be shared via link; proof_link stores that URL.
ALTER TABLE creator_campaigns
  ADD COLUMN IF NOT EXISTS proof_link TEXT;

COMMENT ON COLUMN creator_campaigns.proof_link IS 'Optional link proof for SM panel (e.g. story URL). Used when sm_panel_activity_type is instagram_story/tiktok_story or when creator shares a link instead of screenshot.';
