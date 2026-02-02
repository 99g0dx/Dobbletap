-- Enforce contest_audience = 'fans_only': only brand_fans can submit.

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
  VALUES (p_campaign_id, auth.uid(), trim(p_post_url), NULLIF(trim(p_note), ''), 'pending_review')
  ON CONFLICT (campaign_id, creator_id) DO UPDATE SET
    post_url = EXCLUDED.post_url,
    note = EXCLUDED.note,
    status = 'pending_review',
    updated_at = NOW();

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_contest_entry(UUID, TEXT, TEXT) TO authenticated;
