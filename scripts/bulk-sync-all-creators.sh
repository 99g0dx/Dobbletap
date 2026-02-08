#!/bin/bash
# Bulk Sync All Creators to DTTracker
# One-time script to sync all existing Dobbletap creators to DTTracker

set -e

echo "========================================"
echo "Bulk Creator Sync to DTTracker"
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
CRON_SECRET="${CRON_SECRET:-}"

if [ -z "$CRON_SECRET" ]; then
  echo -e "${RED}Error: CRON_SECRET environment variable not set${NC}"
  echo ""
  echo "Get it with:"
  echo "  supabase secrets list --project-ref qetwrowpllnkucyxoojp | grep CRON_SECRET"
  echo ""
  echo "Then set it:"
  echo "  export CRON_SECRET=\"your-cron-secret-here\""
  exit 1
fi

echo -e "${YELLOW}⚠ WARNING: This will sync ALL creators from Dobbletap to DTTracker${NC}"
echo ""
echo "This is a bulk operation that:"
echo "- Fetches all creators with social accounts"
echo "- Sends them to DTTracker in batches of 100"
echo "- May take several minutes depending on total count"
echo ""

read -p "Continue? (yes/no): " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Aborted."
  exit 0
fi

echo ""
echo -e "${BLUE}Starting bulk sync...${NC}"
echo ""

# Call the sync endpoint without creatorIds to sync all
RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
  "${DOBBLETAP_URL}/sync/creator-sync?secret=${CRON_SECRET}" \
  -H "Content-Type: application/json" \
  -d '{}')

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" = "200" ]; then
  echo -e "${GREEN}✓${NC} Bulk sync completed"
  echo ""
  echo "Response:"
  echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"

  # Parse and display summary
  SYNCED=$(echo "$BODY" | grep -o '"synced":[0-9]*' | cut -d: -f2 || echo "0")
  FAILED=$(echo "$BODY" | grep -o '"failed":[0-9]*' | cut -d: -f2 || echo "0")
  TOTAL=$(echo "$BODY" | grep -o '"total":[0-9]*' | cut -d: -f2 || echo "0")

  echo ""
  echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${GREEN}Bulk Sync Results:${NC}"
  echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo "   Total creators: $TOTAL"
  echo "   ✅ Synced: $SYNCED"
  echo "   ❌ Failed: $FAILED"
  echo ""

  if [ "$FAILED" -gt 0 ]; then
    echo -e "${YELLOW}⚠ Some creators failed to sync${NC}"
    echo "Check the errors in the response above"
  else
    echo -e "${GREEN}🎉 All creators synced successfully!${NC}"
  fi
else
  echo -e "${RED}✗${NC} Bulk sync failed (HTTP $HTTP_CODE)"
  echo "Response: $BODY"
  exit 1
fi

echo ""
echo "Verification Steps:"
echo ""
echo "1. Check DTTracker database for synced creators:"
echo "   SELECT COUNT(*) FROM creators WHERE dobble_tap_creator_id IS NOT NULL;"
echo ""
echo "2. View recent syncs:"
echo "   SELECT id, handle, platform, follower_count, created_at"
echo "   FROM creators"
echo "   WHERE dobble_tap_creator_id IS NOT NULL"
echo "   ORDER BY created_at DESC LIMIT 20;"
echo ""
echo "3. Check Dobbletap edge function logs:"
echo "   https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions"
echo ""
