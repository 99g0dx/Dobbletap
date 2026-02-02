-- Contest entry submission (validates campaign type and end date); contest payout RPC.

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

  SELECT campaign_id, campaign_type, contest_end_at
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

-- Contest payout: after contest_end_at, pay selected entrants by rank from contest_rules.tiers.
-- Creates creator_campaigns and wallet_ledger for each winner; idempotent.

CREATE OR REPLACE FUNCTION public.complete_contest_payout(p_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign RECORD;
  v_entry RECORD;
  v_tier JSONB;
  v_tiers JSONB;
  v_amount NUMERIC;
  v_cc_id UUID;
  v_wallet_id UUID;
  v_already BOOLEAN;
BEGIN
  SELECT campaign_id, campaign_type, contest_end_at, contest_rules, created_by
  INTO v_campaign FROM campaigns WHERE campaign_id = p_campaign_id;

  IF v_campaign.campaign_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;
  IF v_campaign.campaign_type <> 'contest' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not a contest campaign');
  END IF;
  IF v_campaign.contest_end_at IS NULL OR v_campaign.contest_end_at > NOW() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Contest has not ended');
  END IF;
  IF v_campaign.created_by IS NOT NULL AND v_campaign.created_by <> auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not campaign owner');
  END IF;

  v_tiers := v_campaign.contest_rules->'tiers';
  IF v_tiers IS NULL OR jsonb_array_length(v_tiers) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No contest tiers defined');
  END IF;

  FOR v_entry IN
    SELECT id, creator_id, rank
    FROM contest_entries
    WHERE campaign_id = p_campaign_id AND status = 'selected' AND rank IS NOT NULL
    ORDER BY rank
  LOOP
    -- Resolve tier amount by rank
    v_amount := NULL;
    FOR v_tier IN SELECT * FROM jsonb_array_elements(v_tiers)
    LOOP
      IF (v_tier->>'rankStart')::INT <= v_entry.rank AND (v_tier->>'rankEnd')::INT >= v_entry.rank THEN
        v_amount := (v_tier->>'amountNgn')::NUMERIC;
        EXIT;
      END IF;
    END LOOP;

    IF v_amount IS NULL OR v_amount <= 0 THEN
      CONTINUE;
    END IF;

    -- Idempotent: skip if already paid (creator_campaigns exists and has ledger completed)
    SELECT EXISTS (
      SELECT 1 FROM creator_campaigns cc
      JOIN wallet_ledger wl ON wl.creator_campaign_id = cc.id AND wl.type = 'campaign_earning' AND wl.status = 'completed'
      WHERE cc.creator_id = v_entry.creator_id AND cc.campaign_id = p_campaign_id
    ) INTO v_already;
    IF v_already THEN
      CONTINUE;
    END IF;

    -- Get or create creator_campaigns row
    SELECT id INTO v_cc_id FROM creator_campaigns
    WHERE creator_id = v_entry.creator_id AND campaign_id = p_campaign_id;

    IF v_cc_id IS NULL THEN
      INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, offer_date)
      VALUES (v_entry.creator_id, p_campaign_id, 'paid', v_amount, NOW())
      RETURNING id INTO v_cc_id;
    ELSE
      UPDATE creator_campaigns SET rate = v_amount, status = 'paid', updated_at = NOW() WHERE id = v_cc_id;
    END IF;

    SELECT wallet_id INTO v_wallet_id FROM creators WHERE creator_id = v_entry.creator_id;
    IF v_wallet_id IS NULL THEN
      CONTINUE;
    END IF;

    INSERT INTO wallet_ledger (wallet_id, type, amount, currency, status, creator_campaign_id, note, completed_at)
    VALUES (v_wallet_id, 'campaign_earning', v_amount, 'NGN', 'completed', v_cc_id, 'Contest prize (rank ' || v_entry.rank || ')', NOW());
  END LOOP;

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_contest_payout(UUID) TO authenticated;
