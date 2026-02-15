-- Require creators to have a connected handle for the campaign's platform before submitting a contest entry.
-- e.g. A creator cannot apply for a TikTok contest if they don't have a TikTok account connected in Profile.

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
  v_platform TEXT;
BEGIN
  IF p_post_url IS NULL OR trim(p_post_url) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Post URL is required');
  END IF;

  SELECT campaign_id, campaign_type, platform, contest_end_at, contest_audience, created_by,
         (contest_rules->>'platform') AS contest_rules_platform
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

  -- Resolve required platform: campaign.platform or contest_rules.platform, normalized to tiktok/instagram/youtube
  v_platform := lower(trim(coalesce(v_campaign.contest_rules_platform, v_campaign.platform, '')));
  IF v_platform NOT IN ('tiktok', 'instagram', 'youtube') THEN
    v_platform := 'tiktok'; -- fallback if missing
  END IF;

  -- Require creator to have a connected account (handle) for this platform
  IF NOT EXISTS (
    SELECT 1 FROM creator_social_accounts csa
    WHERE csa.creator_id = auth.uid()
      AND lower(trim(csa.platform)) = v_platform
      AND trim(coalesce(csa.handle, '')) <> ''
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Connect your ' || initcap(v_platform) || ' account in Profile to participate in this contest.'
    );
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

COMMENT ON FUNCTION public.submit_contest_entry(UUID, TEXT, TEXT) IS 'Submit a contest entry. Requires creator to have a connected handle for the campaign platform (tiktok/instagram/youtube).';
