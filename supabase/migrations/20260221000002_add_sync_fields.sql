-- Add DTTracker sync tracking fields to existing tables.
-- Tracks sync status and DTTracker IDs for bidirectional reference.

-- Add sync fields to creator_campaigns
ALTER TABLE creator_campaigns 
  ADD COLUMN IF NOT EXISTS dttracker_id TEXT,
  ADD COLUMN IF NOT EXISTS last_synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN creator_campaigns.dttracker_id IS 'Corresponding ID in DTTracker for this campaign assignment.';
COMMENT ON COLUMN creator_campaigns.last_synced_to_dttracker_at IS 'Timestamp of last successful sync to DTTracker.';

-- Add sync fields to assets (content submissions)
ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS dttracker_asset_id TEXT,
  ADD COLUMN IF NOT EXISTS synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN assets.dttracker_asset_id IS 'Corresponding submission ID in DTTracker.';
COMMENT ON COLUMN assets.synced_to_dttracker_at IS 'Timestamp when this asset was synced to DTTracker.';

-- Add sync fields to review_decisions
ALTER TABLE review_decisions
  ADD COLUMN IF NOT EXISTS dttracker_decision_id TEXT,
  ADD COLUMN IF NOT EXISTS synced_to_dttracker_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN review_decisions.dttracker_decision_id IS 'Corresponding decision ID in DTTracker.';
COMMENT ON COLUMN review_decisions.synced_to_dttracker_at IS 'Timestamp when this decision was synced to DTTracker.';

-- Indexes for lookup by DTTracker ID
CREATE INDEX IF NOT EXISTS idx_creator_campaigns_dttracker 
  ON creator_campaigns(dttracker_id)
  WHERE dttracker_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_assets_dttracker 
  ON assets(dttracker_asset_id)
  WHERE dttracker_asset_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_review_decisions_dttracker 
  ON review_decisions(dttracker_decision_id)
  WHERE dttracker_decision_id IS NOT NULL;
