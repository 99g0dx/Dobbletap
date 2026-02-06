-- RPC to ensure platform demo campaigns exist (idempotent). Call from "Load demo campaigns" so agencies see demos without running full migration manually.
CREATE OR REPLACE FUNCTION public.seed_platform_demo_campaigns()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted INT := 0;
BEGIN
  -- 3 request demos
  INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline, campaign_type)
  SELECT NULL, 'Glossy Beauty', 'Spring Skincare Launch', 'tiktok',
    '60-second haul video showcasing 3 products. Tag brand, use #GlossySpring.', 50000, '2 weeks', 'request'
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'Glossy Beauty' AND c.title = 'Spring Skincare Launch' AND c.created_by IS NULL
  );
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline, campaign_type)
  SELECT NULL, 'FitLife', 'Workout Gear Drops', 'instagram',
    '3 Reels + 5 Stories. Show morning routine with FitLife gear.', 85000, '3 weeks', 'request'
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'FitLife' AND c.title = 'Workout Gear Drops' AND c.created_by IS NULL
  );

  INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline, campaign_type)
  SELECT NULL, 'TechHub', 'Wireless Earbuds Unboxing', 'youtube',
    '1 unboxing video + 1 week later review. Include discount code.', 120000, '1 month', 'request'
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'TechHub' AND c.title = 'Wireless Earbuds Unboxing' AND c.created_by IS NULL
  );

  -- 1 sm_panel demo
  INSERT INTO campaigns (
    created_by, brand, title, platform, deliverable, compensation, timeline,
    campaign_type, sm_panel_activity_type
  )
  SELECT NULL, 'Vibe Music', 'Like & Comment on Pinned Post', 'instagram',
    'Like the pinned post and leave a genuine comment. Stay on brand.', 0, '1 week',
    'sm_panel', 'comment'
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'Vibe Music' AND c.title = 'Like & Comment on Pinned Post' AND c.created_by IS NULL
  );

  -- 3 contest demos
  INSERT INTO campaigns (
    created_by, brand, title, platform, deliverable, compensation, timeline,
    campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
  )
  SELECT NULL, 'BeatDrop Records', 'Summer Dance Challenge', 'tiktok',
    'Create a dance video using the official sound. Hashtags optional.', 0, '14 days',
    'contest', 1500000, 10, NOW() + INTERVAL '14 days',
    '{"platform": "tiktok", "duration_days": 14, "must_use_sound": true, "hashtags_optional": true, "selection_criteria": "Winners ranked by total likes on your entry post.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 375000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 270000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 225000}, {"rankStart": 4, "rankEnd": 5, "amountNgn": 150000}, {"rankStart": 6, "rankEnd": 10, "amountNgn": 60000}]}'::jsonb
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'BeatDrop Records' AND c.title = 'Summer Dance Challenge' AND c.created_by IS NULL
  );

  INSERT INTO campaigns (
    created_by, brand, title, platform, deliverable, compensation, timeline,
    campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
  )
  SELECT NULL, 'SnapEats', 'Best Food Reel Contest', 'instagram',
    'Post a Reel featuring your best homemade or restaurant dish. Hashtags optional.', 0, '21 days',
    'contest', 800000, 10, NOW() + INTERVAL '21 days',
    '{"platform": "instagram", "duration_days": 21, "must_use_sound": false, "hashtags_optional": true, "selection_criteria": "Top 10 by Reel likes.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 200000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 180000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 150000}, {"rankStart": 4, "rankEnd": 10, "amountNgn": 35000}]}'::jsonb
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'SnapEats' AND c.title = 'Best Food Reel Contest' AND c.created_by IS NULL
  );

  INSERT INTO campaigns (
    created_by, brand, title, platform, deliverable, compensation, timeline,
    campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
  )
  SELECT NULL, 'StyleHub', 'OOTD Challenge', 'instagram',
    'Share your best outfit of the day in a Reel or TikTok. Tag @StyleHubNG.', 0, '10 days',
    'contest', 500000, 10, NOW() + INTERVAL '10 days',
    '{"platform": "instagram", "duration_days": 10, "must_use_sound": false, "hashtags_optional": true, "selection_criteria": "Judged by our team. Top 5 win.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 125000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 90000}, {"rankStart": 3, "rankEnd": 5, "amountNgn": 45000}]}'::jsonb
  WHERE NOT EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.brand = 'StyleHub' AND c.title = 'OOTD Challenge' AND c.created_by IS NULL
  );

  RETURN jsonb_build_object('ok', true, 'message', 'Demo campaigns ready.');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_platform_demo_campaigns() TO authenticated;
