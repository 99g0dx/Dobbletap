#!/bin/bash
# Debug why offer_sent webhook is failing

set -e

echo "========================================="
echo "Debugging offer_sent Webhook"
echo "========================================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Test data
ACTIVATION_ID="be6502a1-9161-4eee-9f5c-9f422517df1e"
CREATOR_ID="29f99241-53d1-4f78-b9b0-2169f4a15a49"
ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c"

echo -e "${BLUE}Step 1: Check if campaign exists${NC}"
echo "Activation ID: $ACTIVATION_ID"
echo ""

CAMPAIGN=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/campaigns?source_campaign_id=eq.$ACTIVATION_ID&select=campaign_id,brand_id,source_campaign_id" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

echo "$CAMPAIGN" | jq '.'

if [ "$(echo "$CAMPAIGN" | jq 'length')" = "0" ]; then
  echo -e "${RED}✗ Campaign NOT found in Dobbletap${NC}"
  echo ""
  echo "This is the problem! The campaign needs to exist in Dobbletap first."
  echo ""
  echo "Check DTTracker campaign sync:"
  echo "1. Was the campaign synced from DTTracker to Dobbletap?"
  echo "2. Does campaigns table have a row with source_campaign_id = '$ACTIVATION_ID'?"
  echo ""
  echo "To sync campaign manually, see docs/dttracker-integration/CAMPAIGN_SYNC.md"
  exit 1
else
  CAMPAIGN_ID=$(echo "$CAMPAIGN" | jq -r '.[0].campaign_id')
  echo -e "${GREEN}✓ Campaign found${NC}"
  echo "Dobbletap campaign_id: $CAMPAIGN_ID"
fi

echo ""
echo -e "${BLUE}Step 2: Check if creator exists${NC}"
echo "Creator ID: $CREATOR_ID"
echo ""

CREATOR=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creators?creator_id=eq.$CREATOR_ID&select=creator_id,display_name" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

echo "$CREATOR" | jq '.'

if [ "$(echo "$CREATOR" | jq 'length')" = "0" ]; then
  echo -e "${RED}✗ Creator NOT found in Dobbletap${NC}"
  echo ""
  echo "This is the problem! The creator doesn't exist in Dobbletap."
  echo ""
  echo "The creator exists in profiles but needs a row in creators table."
  echo ""
  echo "Check if user has creator profile:"

  PROFILE=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/profiles?user_id=eq.$CREATOR_ID&select=user_id,email,full_name" \
    -H "apikey: $ANON_KEY" \
    -H "Authorization: Bearer $ANON_KEY")

  echo "$PROFILE" | jq '.'

  if [ "$(echo "$PROFILE" | jq 'length')" = "0" ]; then
    echo -e "${RED}✗ User doesn't exist at all!${NC}"
  else
    echo -e "${YELLOW}⚠ User exists in profiles but not in creators table${NC}"
    echo ""
    echo "To fix: User needs to complete creator onboarding or be migrated to creators table"
  fi
  exit 1
else
  echo -e "${GREEN}✓ Creator found${NC}"
fi

echo ""
echo -e "${BLUE}Step 3: Check if creator_campaigns table exists${NC}"
echo ""

CREATOR_CAMPAIGNS=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creator_campaigns?limit=1" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

if echo "$CREATOR_CAMPAIGNS" | grep -q "relation.*does not exist"; then
  echo -e "${RED}✗ creator_campaigns table doesn't exist!${NC}"
  echo ""
  echo "This should not happen - table was created in initial migration."
  echo "Check: supabase/migrations/20260124000000_core_mvp_foundation.sql"
  exit 1
else
  echo -e "${GREEN}✓ creator_campaigns table exists${NC}"
fi

echo ""
echo -e "${BLUE}Step 4: Check if offer already exists${NC}"
echo ""

EXISTING_OFFER=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creator_campaigns?creator_id=eq.$CREATOR_ID&campaign_id=eq.$CAMPAIGN_ID&select=id,status,rate,created_at" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

echo "$EXISTING_OFFER" | jq '.'

if [ "$(echo "$EXISTING_OFFER" | jq 'length')" = "0" ]; then
  echo -e "${YELLOW}⚠ No existing offer (will be created)${NC}"
else
  echo -e "${GREEN}✓ Offer already exists (will be updated)${NC}"
fi

echo ""
echo -e "${BLUE}Step 5: Test the webhook${NC}"
echo ""

PAYLOAD="{
  \"eventType\": \"offer_sent\",
  \"timestamp\": \"$(date -u +"%Y-%m-%dT%H:%M:%SZ")\",
  \"data\": {
    \"activation_id\": \"$ACTIVATION_ID\",
    \"creator_id\": \"$CREATOR_ID\",
    \"amount\": 50000,
    \"deadline\": \"2026-02-14T23:59:59Z\",
    \"message\": \"Test offer via debug script\"
  }
}"

echo "Sending payload:"
echo "$PAYLOAD" | jq '.'
echo ""

RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ANON_KEY" \
  -d "$PAYLOAD")

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" = "200" ]; then
  echo -e "${GREEN}✓ Webhook delivered (HTTP $HTTP_CODE)${NC}"
  echo ""
  echo "Response:"
  echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"

  if echo "$BODY" | grep -q '"status":"ok"'; then
    echo ""
    echo -e "${GREEN}🎉 SUCCESS! Offer created/updated${NC}"

    # Verify offer was created
    echo ""
    echo -e "${BLUE}Step 6: Verify offer in database${NC}"

    VERIFY=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creator_campaigns?creator_id=eq.$CREATOR_ID&campaign_id=eq.$CAMPAIGN_ID&select=id,status,rate,deadline,offer_date" \
      -H "apikey: $ANON_KEY" \
      -H "Authorization: Bearer $ANON_KEY")

    echo "$VERIFY" | jq '.'

    if [ "$(echo "$VERIFY" | jq 'length')" != "0" ]; then
      echo ""
      echo -e "${GREEN}✓ Offer exists in creator_campaigns table${NC}"
      echo -e "${GREEN}✓ Status: $(echo "$VERIFY" | jq -r '.[0].status')${NC}"
      echo -e "${GREEN}✓ Rate: $(echo "$VERIFY" | jq -r '.[0].rate')${NC}"
    fi
  else
    echo ""
    echo -e "${YELLOW}⚠ Webhook succeeded but returned an error${NC}"
    echo "This might be expected (e.g., 'Campaign not found')"
  fi
else
  echo -e "${RED}✗ Webhook failed (HTTP $HTTP_CODE)${NC}"
  echo ""
  echo "Response:"
  echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}Debug Summary${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Campaign ID (DTTracker): $ACTIVATION_ID"
echo "Campaign ID (Dobbletap): $CAMPAIGN_ID"
echo "Creator ID: $CREATOR_ID"
echo ""
echo "Next steps if still failing:"
echo "1. Check edge function logs:"
echo "   https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs"
echo ""
echo "2. Look for errors around $(date -u +"%Y-%m-%d %H:%M") UTC"
echo ""
echo "3. Search logs for: 'offer_sent' or 'activation_id: $ACTIVATION_ID'"
echo ""
