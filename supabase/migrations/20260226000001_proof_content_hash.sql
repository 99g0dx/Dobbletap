-- Screenshot fraud detection: store content hash for manual proofs and flag duplicates.
-- Same image used for multiple campaigns can be flagged for admin review.

ALTER TABLE creator_campaigns
  ADD COLUMN IF NOT EXISTS proof_content_hash TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS proof_duplicate_suspected BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN creator_campaigns.proof_content_hash IS 'SHA-256 hash of proof image bytes. Used to detect duplicate/reused screenshots across campaigns.';
COMMENT ON COLUMN creator_campaigns.proof_duplicate_suspected IS 'True if the same proof_content_hash was found on another creator_campaign (possible reuse). Admin should review.';

CREATE INDEX IF NOT EXISTS idx_creator_campaigns_proof_content_hash
  ON creator_campaigns(proof_content_hash)
  WHERE proof_content_hash IS NOT NULL;
