-- Seed admin_platform key for Admin Settings (fees, minimums).
-- Admin UI reads/writes this key; Edge Function PATCH /admin/settings/platform updates it.

INSERT INTO platform_settings (key, value, updated_at)
VALUES (
  'admin_platform',
  '{"platform_fee_percentage": 15, "min_withdrawal_amount": 5000, "auto_approval_threshold": 80}'::jsonb,
  NOW()
)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  updated_at = NOW();
