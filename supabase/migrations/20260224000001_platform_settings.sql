-- Platform-wide settings (e.g. withdrawal mode: manual vs automatic Paystack).
-- Authenticated users can read; only backend/admin updates via Edge Function.

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE platform_settings IS 'Platform-wide key/value settings. E.g. withdrawal_mode: manual (you pay from bank) or auto (Paystack balance).';

ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read (so creator app can send correct manual flag on withdraw)
CREATE POLICY platform_settings_select_authenticated ON platform_settings
  FOR SELECT TO authenticated
  USING (true);

-- Only service role / backend can insert/update (via Edge Function)
-- No policy for INSERT/UPDATE so only superuser/service_role can write

INSERT INTO platform_settings (key, value)
VALUES ('withdrawal_mode', '{"manual": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
