-- Add Quote Fields to Creator Request Items
-- Run this in Supabase SQL Editor

BEGIN;

-- Add quoted_amount and response_message fields
ALTER TABLE creator_request_items
ADD COLUMN IF NOT EXISTS quoted_amount INTEGER,
ADD COLUMN IF NOT EXISTS response_message TEXT;

-- Add comments
COMMENT ON COLUMN creator_request_items.quoted_amount IS 'Creator quoted price in Naira';
COMMENT ON COLUMN creator_request_items.response_message IS 'Optional message from creator to brand';

COMMIT;

-- Verify
SELECT 'Quote fields added successfully!' as result;
