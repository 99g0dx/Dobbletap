-- Add quote fields to creator_request_items
-- Enables creators to quote their price when accepting requests

ALTER TABLE creator_request_items
ADD COLUMN IF NOT EXISTS quoted_amount INTEGER,
ADD COLUMN IF NOT EXISTS response_message TEXT;

COMMENT ON COLUMN creator_request_items.quoted_amount IS 'Creator quoted price in Naira';
COMMENT ON COLUMN creator_request_items.response_message IS 'Optional message from creator to brand';
