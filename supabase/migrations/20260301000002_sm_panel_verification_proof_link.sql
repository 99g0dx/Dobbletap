-- Queue SM panel verification when proof_link is set (story-only submissions).
-- Extend trigger WHEN and include proof_link in job metadata.

CREATE OR REPLACE FUNCTION queue_sm_panel_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_type TEXT;
BEGIN
  SELECT campaign_type INTO v_campaign_type
  FROM campaigns
  WHERE campaign_id = NEW.campaign_id;

  IF v_campaign_type = 'sm_panel' AND (NEW.sm_verification_status IS NULL OR NEW.sm_verification_status = 'pending') THEN
    INSERT INTO verification_jobs (
      job_type,
      entity_id,
      status,
      metadata
    ) VALUES (
      'sm_panel',
      NEW.id,
      'queued',
      jsonb_build_object(
        'campaign_id', NEW.campaign_id,
        'creator_id', NEW.creator_id,
        'proof_asset_url', NEW.proof_asset_url,
        'proof_link', NEW.proof_link
      )
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_queue_sm_panel_verification_update ON creator_campaigns;
CREATE TRIGGER trigger_queue_sm_panel_verification_update
  AFTER UPDATE ON creator_campaigns
  FOR EACH ROW
  WHEN (
    (OLD.proof_asset_url IS NULL AND NEW.proof_asset_url IS NOT NULL)
    OR (OLD.proof_link IS NULL AND NEW.proof_link IS NOT NULL)
    OR (OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('submitted', 'posted', 'posted_submitted'))
  )
  EXECUTE FUNCTION queue_sm_panel_verification();
