-- Execution campaign source: standalone (created in Dobble Tap) vs dttracker (created from DTTracker).
-- DTTracker owns campaign intent and analytics; Dobble Tap executes only.

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'standalone'
    CHECK (source IN ('standalone', 'dttracker')),
  ADD COLUMN IF NOT EXISTS source_campaign_id TEXT;

COMMENT ON COLUMN campaigns.source IS 'standalone = created in Dobble Tap; dttracker = created from DTTracker (intent/tracking live there).';
COMMENT ON COLUMN campaigns.source_campaign_id IS 'DTTracker campaign id when source = dttracker.';

CREATE INDEX IF NOT EXISTS idx_campaigns_source_source_campaign_id ON campaigns(source, source_campaign_id);
