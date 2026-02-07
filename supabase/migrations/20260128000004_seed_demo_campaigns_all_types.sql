-- Demo campaigns for all types (request, sm_panel, contest).
-- Ensures 3 request demos, 1 sm_panel, 3 contests; seed_demo_campaigns offers all 7 to creators.

-- 0. Ensure 3 request demo campaigns exist (idempotent; omit campaign_type so this runs before or after 20260128000001)
INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline)
SELECT NULL, 'Glossy Beauty', 'Spring Skincare Launch', 'tiktok',
  '60-second haul video showcasing 3 products. Tag brand, use #GlossySpring.', 50000, '2 weeks'
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'Glossy Beauty' AND c.title = 'Spring Skincare Launch' AND c.created_by IS NULL
);

INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline)
SELECT NULL, 'FitLife', 'Workout Gear Drops', 'instagram',
  '3 Reels + 5 Stories. Show morning routine with FitLife gear.', 85000, '3 weeks'
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'FitLife' AND c.title = 'Workout Gear Drops' AND c.created_by IS NULL
);

INSERT INTO campaigns (created_by, brand, title, platform, deliverable, compensation, timeline)
SELECT NULL, 'TechHub', 'Wireless Earbuds Unboxing', 'youtube',
  '1 unboxing video + 1 week later review. Include discount code.', 120000, '1 month'
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'TechHub' AND c.title = 'Wireless Earbuds Unboxing' AND c.created_by IS NULL
);

-- Backfill campaign_type for existing rows (when column exists from 20260128000001)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'campaigns' AND column_name = 'campaign_type') THEN
    UPDATE campaigns SET campaign_type = 'request'
    WHERE created_by IS NULL
      AND (campaign_type IS NULL OR campaign_type <> 'request')
      AND (
        (brand = 'Glossy Beauty' AND title = 'Spring Skincare Launch')
        OR (brand = 'FitLife' AND title = 'Workout Gear Drops')
        OR (brand = 'TechHub' AND title = 'Wireless Earbuds Unboxing')
      );
  END IF;
END $$;

-- 1. SM Panel demo campaign
INSERT INTO campaigns (
  created_by, brand, title, platform, deliverable, compensation, timeline,
  campaign_type, sm_panel_activity_type
)
SELECT
  NULL, 'Vibe Music', 'Like & Comment on Pinned Post', 'instagram',
  'Like the pinned post and leave a genuine comment. Stay on brand.', 0, '1 week',
  'sm_panel', 'comment'
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'Vibe Music' AND c.title = 'Like & Comment on Pinned Post' AND c.created_by IS NULL
);

-- 2. Contest demo campaigns (3 total: dance, food, fashion)
INSERT INTO campaigns (
  created_by, brand, title, platform, deliverable, compensation, timeline,
  campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
)
SELECT
  NULL, 'BeatDrop Records', 'Summer Dance Challenge', 'tiktok',
  'Create a dance video using the official sound. Hashtags optional.', 0,
  '14 days',
  'contest', 1500000, 20, NOW() + INTERVAL '14 days',
  '{"platform": "tiktok", "duration_days": 14, "must_use_sound": true, "hashtags_optional": true, "suggested_hashtags": ["#SummerDanceChallenge", "#BeatDrop"], "selection_criteria": "Winners ranked by total likes on your entry post. Ties broken by comments.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 300000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 180000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 120000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 35294}]}'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'BeatDrop Records' AND c.title = 'Summer Dance Challenge' AND c.created_by IS NULL
);

INSERT INTO campaigns (
  created_by, brand, title, platform, deliverable, compensation, timeline,
  campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
)
SELECT
  NULL, 'SnapEats', 'Best Food Reel Contest', 'instagram',
  'Post a Reel featuring your best homemade or restaurant dish. Hashtags optional.', 0,
  '21 days',
  'contest', 800000, 15, NOW() + INTERVAL '21 days',
  '{"platform": "instagram", "duration_days": 21, "must_use_sound": false, "hashtags_optional": true, "suggested_hashtags": ["#SnapEatsContest", "#FoodReel"], "selection_criteria": "Top 20 by Reel likes. Must be original food content.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 170000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 102000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 68000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 20000}]}'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'SnapEats' AND c.title = 'Best Food Reel Contest' AND c.created_by IS NULL
);

INSERT INTO campaigns (
  created_by, brand, title, platform, deliverable, compensation, timeline,
  campaign_type, prize_pool_total, contest_platform_fee_percent, contest_end_at, contest_rules
)
SELECT
  NULL, 'StyleHub', 'OOTD Challenge', 'instagram',
  'Share your best outfit of the day in a Reel or TikTok. Tag @StyleHubNG. Hashtags optional.', 0,
  '10 days',
  'contest', 500000, 20, NOW() + INTERVAL '10 days',
  '{"platform": "instagram", "duration_days": 10, "must_use_sound": false, "hashtags_optional": true, "suggested_hashtags": ["#StyleHubOOTD", "#OOTDChallenge"], "selection_criteria": "Judged by our team on creativity and style fit. Top 20 win.", "tiers": [{"rankStart": 1, "rankEnd": 1, "amountNgn": 100000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 60000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 40000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 11765}]}'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM campaigns c
  WHERE c.brand = 'StyleHub' AND c.title = 'OOTD Challenge' AND c.created_by IS NULL
);

-- Backfill selection_criteria on existing demo contest rows (idempotent)
UPDATE campaigns
SET contest_rules = jsonb_set(
  COALESCE(contest_rules, '{}'::jsonb),
  '{selection_criteria}',
  to_jsonb(v.val::text)
)
FROM (VALUES
  ('BeatDrop Records', 'Summer Dance Challenge', 'Winners ranked by total likes on your entry post. Ties broken by comments.'),
  ('SnapEats', 'Best Food Reel Contest', 'Top 20 by Reel likes. Must be original food content.'),
  ('StyleHub', 'OOTD Challenge', 'Judged by our team on creativity and style fit. Top 20 win.')
) AS v(brand, title, val)
WHERE campaigns.created_by IS NULL
  AND campaigns.brand = v.brand AND campaigns.title = v.title
  AND campaigns.campaign_type = 'contest'
  AND (campaigns.contest_rules->>'selection_criteria' IS NULL OR campaigns.contest_rules->>'selection_criteria' = '');

-- Update tiers for existing demo contest campaigns to new 20-place structure
UPDATE campaigns
SET contest_rules = jsonb_set(
  contest_rules,
  '{tiers}',
  v.tiers::jsonb
)
FROM (VALUES
  ('BeatDrop Records', 'Summer Dance Challenge', '[{"rankStart": 1, "rankEnd": 1, "amountNgn": 300000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 180000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 120000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 35294}]'::jsonb),
  ('SnapEats', 'Best Food Reel Contest', '[{"rankStart": 1, "rankEnd": 1, "amountNgn": 170000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 102000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 68000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 20000}]'::jsonb),
  ('StyleHub', 'OOTD Challenge', '[{"rankStart": 1, "rankEnd": 1, "amountNgn": 100000}, {"rankStart": 2, "rankEnd": 2, "amountNgn": 60000}, {"rankStart": 3, "rankEnd": 3, "amountNgn": 40000}, {"rankStart": 4, "rankEnd": 20, "amountNgn": 11765}]'::jsonb)
) AS v(brand, title, tiers)
WHERE campaigns.created_by IS NULL
  AND campaigns.brand = v.brand AND campaigns.title = v.title
  AND campaigns.campaign_type = 'contest';

-- 3. Update seed_demo_campaigns to include sm_panel and 3 contest offers (7 total)
CREATE OR REPLACE FUNCTION public.seed_demo_campaigns()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_deadline TIMESTAMPTZ := NOW() + INTERVAL '14 days';
  v_cids UUID[];
  v_wallet_id UUID;
  v_display_name TEXT;
  v_sm_cid UUID;
  v_contest_cids UUID[];
  v_inserted INT := 0;
  v_row_count INT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Not authenticated');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM creators WHERE creator_id = v_uid) THEN
    v_display_name := 'Creator';
    SELECT COALESCE(full_name, 'Creator') INTO v_display_name FROM profiles WHERE user_id = v_uid LIMIT 1;
    INSERT INTO public.creators (creator_id, display_name, created_at, updated_at)
    VALUES (v_uid, v_display_name, NOW(), NOW())
    ON CONFLICT (creator_id) DO NOTHING;

    SELECT wallet_id INTO v_wallet_id FROM public.wallets WHERE owner_id = v_uid;
    IF v_wallet_id IS NULL THEN
      INSERT INTO public.wallets (owner_id, currency) VALUES (v_uid, 'NGN') RETURNING wallet_id INTO v_wallet_id;
    END IF;
    UPDATE public.creators SET wallet_id = v_wallet_id WHERE creator_id = v_uid AND wallet_id IS NULL;
  END IF;

  -- Request campaigns (3) – match by brand/title so we find them with or without campaign_type
  SELECT ARRAY_AGG(campaign_id ORDER BY CASE
    WHEN brand = 'Glossy Beauty' AND title = 'Spring Skincare Launch' THEN 1
    WHEN brand = 'FitLife' AND title = 'Workout Gear Drops' THEN 2
    WHEN brand = 'TechHub' AND title = 'Wireless Earbuds Unboxing' THEN 3
    ELSE 4
  END)
  INTO v_cids
  FROM campaigns
  WHERE created_by IS NULL
    AND (
      (brand = 'Glossy Beauty' AND title = 'Spring Skincare Launch')
      OR (brand = 'FitLife' AND title = 'Workout Gear Drops')
      OR (brand = 'TechHub' AND title = 'Wireless Earbuds Unboxing')
    );

  IF v_cids IS NULL OR array_length(v_cids, 1) < 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Platform demo campaigns not found. Run migration 20260128000004 first.');
  END IF;

  -- SM Panel campaign (1)
  SELECT campaign_id INTO v_sm_cid FROM campaigns
  WHERE created_by IS NULL
    AND (campaign_type = 'sm_panel' OR campaign_type IS NULL)
    AND brand = 'Vibe Music' AND title = 'Like & Comment on Pinned Post'
  LIMIT 1;

  -- Contest campaigns (3): BeatDrop, SnapEats, StyleHub
  SELECT ARRAY_AGG(campaign_id ORDER BY CASE
    WHEN brand = 'BeatDrop Records' AND title = 'Summer Dance Challenge' THEN 1
    WHEN brand = 'SnapEats' AND title = 'Best Food Reel Contest' THEN 2
    WHEN brand = 'StyleHub' AND title = 'OOTD Challenge' THEN 3
    ELSE 4
  END)
  INTO v_contest_cids
  FROM campaigns
  WHERE created_by IS NULL
    AND (campaign_type = 'contest' OR campaign_type IS NULL)
    AND (
      (brand = 'BeatDrop Records' AND title = 'Summer Dance Challenge')
      OR (brand = 'SnapEats' AND title = 'Best Food Reel Contest')
      OR (brand = 'StyleHub' AND title = 'OOTD Challenge')
    );

  -- Insert only offers the user doesn't already have (ON CONFLICT DO NOTHING)
  INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, deadline, offer_date)
  VALUES
    (v_uid, v_cids[1], 'offered', 50000, v_deadline, NOW()),
    (v_uid, v_cids[2], 'offered', 85000, v_deadline, NOW()),
    (v_uid, v_cids[3], 'offered', 120000, v_deadline, NOW())
  ON CONFLICT (creator_id, campaign_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_sm_cid IS NOT NULL THEN
    INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, deadline, offer_date)
    VALUES (v_uid, v_sm_cid, 'offered', 5000, v_deadline, NOW())
    ON CONFLICT (creator_id, campaign_id) DO NOTHING;
    GET DIAGNOSTICS v_row_count = ROW_COUNT;
    v_inserted := v_inserted + v_row_count;
  END IF;

  -- Offer all demo contest campaigns (rate 0; payout from tiers)
  IF v_contest_cids IS NOT NULL AND array_length(v_contest_cids, 1) >= 1 THEN
    FOR i IN 1..array_length(v_contest_cids, 1) LOOP
      INSERT INTO creator_campaigns (creator_id, campaign_id, status, rate, deadline, offer_date)
      VALUES (v_uid, v_contest_cids[i], 'offered', 0, v_deadline, NOW())
      ON CONFLICT (creator_id, campaign_id) DO NOTHING;
      GET DIAGNOSTICS v_row_count = ROW_COUNT;
      v_inserted := v_inserted + v_row_count;
    END LOOP;
  END IF;

  IF v_inserted > 0 THEN
    RETURN jsonb_build_object('ok', true, 'message', 'Demo offers added (' || v_inserted || ' new).');
  ELSE
    RETURN jsonb_build_object('ok', true, 'message', 'You already have all demo offers.');
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_demo_campaigns() TO authenticated;
