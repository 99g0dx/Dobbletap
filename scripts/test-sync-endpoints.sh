#!/bin/bash
# Test DTTracker sync endpoints
# Usage: ./scripts/test-sync-endpoints.sh

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🧪 Testing DTTracker Sync Endpoints"
echo "===================================="
echo ""

# Check if project ref is provided
if [ -z "$1" ]; then
    echo -e "${YELLOW}Usage: $0 <project-ref> [auth-token]${NC}"
    echo "Example: $0 qetwrowpllnkucyxoojp"
    exit 1
fi

PROJECT_REF="$1"
AUTH_TOKEN="${2:-}"
CRON_SECRET="${CRON_SECRET:-}"

BASE_URL="https://${PROJECT_REF}.supabase.co/functions/v1/make-server-8061e72e"

echo "Project: $PROJECT_REF"
echo "Base URL: $BASE_URL"
echo ""

# Test 1: Sync Queue Status
echo -e "${GREEN}Test 1: Sync Queue Status${NC}"
if [ -z "$AUTH_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  Skipping (no auth token provided)${NC}"
else
    STATUS=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "${BASE_URL}/sync/queue-status")
    echo "Response: $STATUS"
fi
echo ""

# Test 2: Process Sync Queue (requires CRON_SECRET)
echo -e "${GREEN}Test 2: Process Sync Queue${NC}"
if [ -z "$CRON_SECRET" ]; then
    echo -e "${YELLOW}⚠️  Skipping (CRON_SECRET not set)${NC}"
    echo "   Set CRON_SECRET environment variable to test"
else
    RESULT=$(curl -s -X POST \
        -H "x-cron-secret: $CRON_SECRET" \
        -H "Content-Type: application/json" \
        "${BASE_URL}/sync/process-queue")
    echo "Response: $RESULT"
fi
echo ""

# Test 3: Contest Entry Submission Sync (requires auth token and test data)
echo -e "${GREEN}Test 3: Contest Entry Submission Sync${NC}"
if [ -z "$AUTH_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  Skipping (no auth token provided)${NC}"
else
    echo "This test requires valid entry data. Skipping automated test."
    echo "Manual test:"
    echo "curl -X POST \\"
    echo "  -H \"Authorization: Bearer <token>\" \\"
    echo "  -H \"Content-Type: application/json\" \\"
    echo "  -d '{\"entryId\":\"<id>\",\"campaignId\":\"<id>\",\"creatorId\":\"<id>\",\"postUrl\":\"https://example.com\"}' \\"
    echo "  ${BASE_URL}/sync/contest-entry-submitted"
fi
echo ""

# Test 4: Contest Entry Status Change Sync
echo -e "${GREEN}Test 4: Contest Entry Status Change Sync${NC}"
if [ -z "$AUTH_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  Skipping (no auth token provided)${NC}"
else
    echo "This test requires valid entry data. Skipping automated test."
    echo "Manual test:"
    echo "curl -X POST \\"
    echo "  -H \"Authorization: Bearer <token>\" \\"
    echo "  -H \"Content-Type: application/json\" \\"
    echo "  -d '{\"entryId\":\"<id>\",\"oldStatus\":\"pending_review\",\"newStatus\":\"selected\"}' \\"
    echo "  ${BASE_URL}/sync/contest-entry-status-change"
fi
echo ""

# Test 5: Creator Sync (Dobbletap → DTTracker)
echo -e "${GREEN}Test 5: Creator Sync${NC}"
if [ -z "$AUTH_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  Skipping (no auth token provided)${NC}"
else
    echo "Call POST /sync/creator-sync with one or two creator UUIDs (creator_id = user_id)."
    echo "Manual test (replace CREATOR_UUID with a real creator_id):"
    echo "  curl -X POST \\"
    echo "    -H \"Authorization: Bearer \$AUTH_TOKEN\" \\"
    echo "    -H \"Content-Type: application/json\" \\"
    echo "    -d '{\"creatorIds\": [\"CREATOR_UUID\"]}' \\"
    echo "    ${BASE_URL}/sync/creator-sync"
    echo "Verify in DTTracker: SELECT * FROM creators WHERE dobble_tap_creator_id IS NOT NULL;"
fi
echo ""

echo -e "${GREEN}✅ Tests completed!${NC}"
echo ""
echo "For full testing, see DEPLOYMENT_GUIDE.md"
