-- Check the most recent creator_request_items
SELECT 
  id,
  creator_id,
  status,
  quoted_amount,
  response_message,
  responded_at,
  created_at
FROM creator_request_items
WHERE id = 'b496e1e8-aaa1-4d00-89ab-9dd920bb91e5'
ORDER BY responded_at DESC NULLS LAST
LIMIT 1;
