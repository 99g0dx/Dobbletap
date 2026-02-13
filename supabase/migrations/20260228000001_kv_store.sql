-- Create kv_store_8061e72e table used by the Edge Function's kv_store.ts module.
-- Stores managed-creator data and other key-value pairs.

CREATE TABLE IF NOT EXISTS kv_store_8061e72e (
  key   TEXT  NOT NULL PRIMARY KEY,
  value JSONB NOT NULL
);

-- Only the service_role key (used by Edge Functions) should access this table.
ALTER TABLE kv_store_8061e72e ENABLE ROW LEVEL SECURITY;
