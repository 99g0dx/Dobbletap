-- Update complete_campaign_earning_internal to only accept posted_verified
-- This enforces consistency and removes the legacy 'posted' status

CREATE OR REPLACE FUNCTION public.complete_campaign_earning_internal(p_creator_campaign_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_creator_id UUID;
  v_rate NUMERIC;
  v_status TEXT;
  v_wallet_id UUID;
  v_exists BOOLEAN;
BEGIN
  SELECT creator_id, rate, status INTO v_creator_id, v_rate, v_status
  FROM creator_campaigns
  WHERE id = p_creator_campaign_id;

  IF v_creator_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign not found');
  END IF;

  -- Only accept posted_verified (not the legacy 'posted' status)
  IF v_status IS NULL OR v_status NOT IN ('posted_verified') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Campaign must be posted_verified before completing payment');
  END IF;

  IF v_rate IS NULL OR v_rate <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid campaign rate');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM wallet_ledger
    WHERE creator_campaign_id = p_creator_campaign_id AND type = 'campaign_earning'
  ) INTO v_exists;
  IF v_exists THEN
    UPDATE creator_campaigns SET status = 'paid', updated_at = NOW() WHERE id = p_creator_campaign_id;
    RETURN jsonb_build_object('ok', true, 'already_completed', true);
  END IF;

  SELECT wallet_id INTO v_wallet_id FROM creators WHERE creator_id = v_creator_id;
  IF v_wallet_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Creator wallet not found');
  END IF;

  INSERT INTO wallet_ledger (wallet_id, type, amount, currency, status, creator_campaign_id, completed_at)
  VALUES (v_wallet_id, 'campaign_earning', v_rate, 'NGN', 'completed', p_creator_campaign_id, NOW());

  UPDATE creator_campaigns SET status = 'paid', updated_at = NOW() WHERE id = p_creator_campaign_id;

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION public.complete_campaign_earning_internal(UUID) IS
'Internal payout completion for Edge function. Only accepts posted_verified status (not legacy posted).';

GRANT EXECUTE ON FUNCTION public.complete_campaign_earning_internal(UUID) TO service_role;
