-- Contest entries: creators submit post URL; status pending_review | selected | rejected.
-- Optional engagement fields for leaderboard; rank set when contest ends.
-- One entry per creator per contest (UNIQUE campaign_id, creator_id).

CREATE TABLE IF NOT EXISTS contest_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(campaign_id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creators(creator_id) ON DELETE CASCADE,
  post_url TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'selected', 'rejected')),
  engagement_likes NUMERIC,
  engagement_views NUMERIC,
  rank INT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(campaign_id, creator_id)
);

COMMENT ON COLUMN contest_entries.post_url IS 'URL of the creator post (TikTok/Reel/etc.).';
COMMENT ON COLUMN contest_entries.status IS 'pending_review: awaiting manager. selected: in contest. rejected: not eligible.';
COMMENT ON COLUMN contest_entries.rank IS 'Final rank (1-based) set when contest ends; used for tier payout.';

CREATE INDEX IF NOT EXISTS idx_contest_entries_campaign ON contest_entries(campaign_id);
CREATE INDEX IF NOT EXISTS idx_contest_entries_creator ON contest_entries(creator_id);
CREATE INDEX IF NOT EXISTS idx_contest_entries_status ON contest_entries(status);

ALTER TABLE contest_entries ENABLE ROW LEVEL SECURITY;

-- Creators: INSERT own entry; SELECT/UPDATE own rows only.
DROP POLICY IF EXISTS contest_entries_insert_own ON contest_entries;
CREATE POLICY contest_entries_insert_own ON contest_entries
  FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS contest_entries_select_own ON contest_entries;
CREATE POLICY contest_entries_select_own ON contest_entries
  FOR SELECT USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS contest_entries_update_own ON contest_entries;
CREATE POLICY contest_entries_update_own ON contest_entries
  FOR UPDATE USING (auth.uid() = creator_id) WITH CHECK (auth.uid() = creator_id);

-- Campaign owner: SELECT all entries for their contest; UPDATE status and rank (review/leaderboard).
DROP POLICY IF EXISTS contest_entries_select_campaign_owner ON contest_entries;
CREATE POLICY contest_entries_select_campaign_owner ON contest_entries
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM campaigns c WHERE c.campaign_id = contest_entries.campaign_id AND c.created_by = auth.uid())
  );

DROP POLICY IF EXISTS contest_entries_update_campaign_owner ON contest_entries;
CREATE POLICY contest_entries_update_campaign_owner ON contest_entries
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM campaigns c WHERE c.campaign_id = contest_entries.campaign_id AND c.created_by = auth.uid())
  );

-- Trigger updated_at
DROP TRIGGER IF EXISTS update_contest_entries_updated_at ON contest_entries;
CREATE TRIGGER update_contest_entries_updated_at
  BEFORE UPDATE ON contest_entries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
