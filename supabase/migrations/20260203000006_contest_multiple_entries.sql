-- Contest: allow up to 5 entries per creator per campaign.
-- Drop one-entry-per-creator constraint and enforce max 5; update submit and payout.

-- 1. Drop UNIQUE(campaign_id, creator_id) so multiple rows per creator per campaign are allowed
ALTER TABLE contest_entries
  DROP CONSTRAINT IF EXISTS contest_entries_campaign_id_creator_id_key;

-- 2. Enforce max 5 entries per creator per campaign via trigger
CREATE OR REPLACE FUNCTION check_contest_entries_max_per_creator()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_count INT;
BEGIN
  SELECT count(*) INTO v_count
  FROM contest_entries
  WHERE campaign_id = NEW.campaign_id AND creator_id = NEW.creator_id;

  IF v_count >= 5 THEN
    RAISE EXCEPTION 'Maximum 5 entries per contest per creator';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_contest_entries_max_per_creator ON contest_entries;
CREATE TRIGGER trigger_contest_entries_max_per_creator
  BEFORE INSERT ON contest_entries
  FOR EACH ROW EXECUTE FUNCTION check_contest_entries_max_per_creator();

COMMENT ON FUNCTION check_contest_entries_max_per_creator() IS 'Enforces max 5 contest entries per creator per campaign';

-- 3. submit_contest_entry: INSERT only, no ON CONFLICT; check count < 5 before insert (fans_only logic preserved)
CREATE OR REPLACE FUNCTION public.submit_contest_entry(
  p_campaign_id UUID,
  p_post_url TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign RECORD;
  v_count INT;
BEGIN
  IF p_post_url IS NULL OR trim(p_post_url) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Post URL is required');
  END IF;

  SELECT campaign_id, campaign_type, contest_end_at, contest_audience, created_by
  INTO v_campaign FROM campaigns WHERE campaign_id = p_campaign_id;

  IF v_campaign.campaign_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;
  IF v_campaign.campaign_type <> 'contest' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not a contest campaign');
  END IF;
  IF v_campaign.contest_end_at IS NULL OR v_campaign.contest_end_at <= NOW() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Contest has ended');
  END IF;

  SELECT count(*) INTO v_count
  FROM contest_entries
  WHERE campaign_id = p_campaign_id AND creator_id = auth.uid();

  IF v_count >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Maximum 5 entries per contest');
  END IF;

  -- Fans-only: only brand_fans (by creator_id or email) can submit
  IF v_campaign.contest_audience = 'fans_only' AND v_campaign.created_by IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM brand_fans bf
      WHERE bf.brand_user_id = v_campaign.created_by
        AND (bf.creator_id = auth.uid() OR bf.email = (SELECT email FROM profiles WHERE user_id = auth.uid() LIMIT 1))
    ) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'This contest is only open to the brand''s community.');
    END IF;
  END IF;

  INSERT INTO contest_entries (campaign_id, creator_id, post_url, note, status)
  VALUES (p_campaign_id, auth.uid(), trim(p_post_url), NULLIF(trim(p_note), ''), 'pending_review');

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_contest_entry(UUID, TEXT, TEXT) TO authenticated;
