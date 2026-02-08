#!/bin/bash
# Test offer_sent webhook with creator_id

set -e

echo "========================================"
echo "Testing offer_sent Webhook"
echo "========================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
WEBHOOK_URL="https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker"
DTTRACKER_SECRET="${DTTRACKER_SECRET:-}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c}"

if [ -z "$DTTRACKER_SECRET" ]; then
  echo -e "${YELLOW}⚠ Note: DTTRACKER_SECRET not set - testing without signature${NC}"
  echo ""
fi

# Test payload
PAYLOAD='{
  "eventType": "offer_sent",
  "timestamp": "2026-02-07T10:00:00Z",
  "data": {
    "activation_id": "be6502a1-9161-4eee-9f5c-9f422517df1e",
    "creator_id": "29f99241-53d1-4f78-b9b0-2169f4a15a49",
    "amount": 50000,
    "deadline": "2026-02-14T23:59:59Z",
    "message": "Optional offer message"
  }
}'

echo -e "${BLUE}Payload:${NC}"
echo "$PAYLOAD" | jq '.'
echo ""

# Calculate HMAC signature if secret is provided
if [ -n "$DTTRACKER_SECRET" ]; then
  SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$DTTRACKER_SECRET" | sed 's/^.* //')
  echo -e "${BLUE}Signature:${NC} $SIGNATURE"
  echo ""

  # Send webhook with signature
  echo -e "${BLUE}Sending webhook with signature...${NC}"
  echo ""

  RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
    "$WEBHOOK_URL" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
    -H "x-dttracker-signature: $SIGNATURE" \
    -d "$PAYLOAD")
else
  # Send webhook without signature
  echo -e "${BLUE}Sending webhook without signature...${NC}"
  echo ""

  RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
    "$WEBHOOK_URL" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
    -d "$PAYLOAD")
fi

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" = "200" ]; then
  echo -e "${GREEN}✓${NC} Webhook delivered successfully (HTTP $HTTP_CODE)"
  echo ""
  echo "Response:"
  echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
  echo -e "${RED}✗${NC} Webhook failed (HTTP $HTTP_CODE)"
  echo ""
  echo "Response:"
  echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
  exit 1
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Verification Steps:${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "1. Check that creator_campaign was created/updated:"
echo "   SELECT * FROM creator_campaigns"
echo "   WHERE creator_id = '29f99241-53d1-4f78-b9b0-2169f4a15a49'"
echo "   AND campaign_id = (SELECT campaign_id FROM campaigns WHERE source_campaign_id = 'be6502a1-9161-4eee-9f5c-9f422517df1e');"
echo ""
echo "2. Verify the offer details:"
echo "   - status should be 'offered'"
echo "   - rate should be 50000"
echo "   - deadline should be 2026-02-14"
echo ""
echo "3. Check edge function logs:"
echo "   https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs"
echo ""
