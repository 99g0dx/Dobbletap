-- Apply Creator Requests Migration
-- Run this in Supabase SQL Editor

BEGIN;

-- Creator requests table
CREATE TABLE IF NOT EXISTS creator_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dttracker_request_id UUID NOT NULL UNIQUE,
  campaign_id UUID REFERENCES campaigns(campaign_id) ON DELETE SET NULL,
  campaign_type TEXT NOT NULL,
  campaign_brief TEXT NOT NULL,
  deliverables JSONB NOT NULL,
  posts_per_creator INTEGER NOT NULL,
  usage_rights TEXT NOT NULL,
  deadline DATE NOT NULL,
  urgency TEXT NOT NULL,
  contact_person_name TEXT NOT NULL,
  contact_person_email TEXT NOT NULL,
  contact_person_phone TEXT,
  total_creators INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Creator request items
CREATE TABLE IF NOT EXISTS creator_request_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES creator_requests(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES creators(creator_id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(request_id, creator_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_creator_requests_dttracker_id
  ON creator_requests(dttracker_request_id);
CREATE INDEX IF NOT EXISTS idx_creator_requests_campaign
  ON creator_requests(campaign_id);
CREATE INDEX IF NOT EXISTS idx_creator_request_items_creator
  ON creator_request_items(creator_id, status);
CREATE INDEX IF NOT EXISTS idx_creator_request_items_request
  ON creator_request_items(request_id, status);

-- Enable RLS
ALTER TABLE creator_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator_request_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS creator_requests_select_own ON creator_requests;
CREATE POLICY creator_requests_select_own ON creator_requests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM creator_request_items cri
      WHERE cri.request_id = creator_requests.id
      AND cri.creator_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS creator_requests_select_admin ON creator_requests;
CREATE POLICY creator_requests_select_admin ON creator_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS creator_request_items_select_own ON creator_request_items;
CREATE POLICY creator_request_items_select_own ON creator_request_items
  FOR SELECT USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS creator_request_items_update_own ON creator_request_items;
CREATE POLICY creator_request_items_update_own ON creator_request_items
  FOR UPDATE USING (auth.uid() = creator_id)
  WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS creator_request_items_select_admin ON creator_request_items;
CREATE POLICY creator_request_items_select_admin ON creator_request_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS creator_request_items_update_admin ON creator_request_items;
CREATE POLICY creator_request_items_update_admin ON creator_request_items
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Triggers
CREATE TRIGGER update_creator_requests_updated_at
  BEFORE UPDATE ON creator_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_creator_request_items_updated_at
  BEFORE UPDATE ON creator_request_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

COMMIT;

-- Verify
SELECT 'Creator requests tables created successfully!' as result;
