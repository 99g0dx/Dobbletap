#!/bin/bash
# Test Creator Sync to DTTracker
# Tests syncing Dobbletap creators to DTTracker's database

set -e

echo "========================================"
echo "Creator Sync Test"
echo "========================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
DOBBLETAP_URL="https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e"
SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_ROLE_KEY:-}"

if [ -z "$SUPABASE_SERVICE_KEY" ]; then
  echo -e "${RED}Error: SUPABASE_SERVICE_ROLE_KEY environment variable not set${NC}"
  echo "Set it with: export SUPABASE_SERVICE_ROLE_KEY=your-key"
  exit 1
fi

echo -e "${BLUE}Testing Creator Sync...${NC}"
echo ""

# Test 1: Sync specific creator IDs (if provided)
if [ $# -gt 0 ]; then
  echo -e "${BLUE}Test: Syncing specific creators${NC}"
  CREATOR_IDS='['
  for id in "$@"; do
    CREATOR_IDS+="\"$id\","
  done
  CREATOR_IDS="${CREATOR_IDS%,}]"

  echo "Creator IDs: $CREATOR_IDS"

  RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
    "${DOBBLETAP_URL}/sync/creator-sync" \
    -H "Authorization: Bearer ${SUPABASE_SERVICE_KEY}" \
    -H "Content-Type: application/json" \
    -d "{\"creatorIds\": $CREATOR_IDS}")

  HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
  BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

  if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✓${NC} Creator sync successful"
    echo "   Response: $BODY"
  else
    echo -e "${RED}✗${NC} Creator sync failed (HTTP $HTTP_CODE)"
    echo "   Response: $BODY"
    exit 1
  fi
else
  # Test 2: Sync first 10 creators (admin-only, bulk sync test)
  echo -e "${BLUE}Test: Syncing first batch of creators (up to 100)${NC}"
  echo ""

  RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
    "${DOBBLETAP_URL}/sync/creator-sync" \
    -H "Authorization: Bearer ${SUPABASE_SERVICE_KEY}" \
    -H "Content-Type: application/json" \
    -d '{}')

  HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
  BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

  if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✓${NC} Bulk creator sync successful"
    echo "   Response: $BODY"

    # Parse counts from response
    SYNCED=$(echo "$BODY" | grep -o '"synced":[0-9]*' | cut -d: -f2 || echo "0")
    FAILED=$(echo "$BODY" | grep -o '"failed":[0-9]*' | cut -d: -f2 || echo "0")
    TOTAL=$(echo "$BODY" | grep -o '"total":[0-9]*' | cut -d: -f2 || echo "0")

    echo ""
    echo -e "${GREEN}Summary:${NC}"
    echo "   Total creators processed: $TOTAL"
    echo "   Successfully synced: $SYNCED"
    echo "   Failed: $FAILED"
  else
    echo -e "${RED}✗${NC} Bulk creator sync failed (HTTP $HTTP_CODE)"
    echo "   Response: $BODY"
    exit 1
  fi
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ Creator Sync Test Complete!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Next Steps:"
echo "1. Verify creators in DTTracker database:"
echo "   SELECT id, handle, platform, follower_count, dobble_tap_creator_id"
echo "   FROM creators WHERE dobble_tap_creator_id IS NOT NULL"
echo "   ORDER BY created_at DESC LIMIT 10;"
echo ""
echo "2. Check sync status in Dobbletap:"
echo "   SELECT creator_id, display_name, last_synced_to_dttracker_at"
echo "   FROM creators"
echo "   WHERE last_synced_to_dttracker_at IS NOT NULL"
echo "   ORDER BY last_synced_to_dttracker_at DESC LIMIT 10;"
echo ""
