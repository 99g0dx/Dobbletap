#!/bin/bash
# Test DTTracker API endpoints
# Usage: ./test-dttracker-api.sh

set -e

DTTRACKER_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1"
DTTRACKER_KEY="8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e"

echo "======================================"
echo "Testing DTTracker API Endpoints"
echo "======================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

test_endpoint() {
  local name="$1"
  local endpoint="$2"
  local payload="$3"

  echo "Testing: $name"
  echo "Endpoint: $endpoint"
  echo "---"

  RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
    "${DTTRACKER_URL}${endpoint}" \
    -H "Authorization: Bearer ${DTTRACKER_KEY}" \
    -H "Content-Type: application/json" \
    -H "X-Source: dobble-tap" \
    -d "$payload" 2>&1)

  HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
  BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

  case "$HTTP_CODE" in
    200|201|202)
      echo -e "${GREEN}✓${NC} SUCCESS (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      ;;
    400|422)
      echo -e "${YELLOW}⚠${NC}  ENDPOINT EXISTS but payload rejected (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      echo "   → May need to adjust payload format"
      ;;
    401|403)
      echo -e "${RED}✗${NC} AUTHENTICATION FAILED (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      echo "   → Check DTTRACKER_API_KEY"
      ;;
    404)
      echo -e "${RED}✗${NC} ENDPOINT NOT FOUND (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      echo "   → DTTracker needs to implement this endpoint"
      ;;
    500|502|503)
      echo -e "${RED}✗${NC} SERVER ERROR (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      ;;
    *)
      echo -e "${RED}✗${NC} UNEXPECTED (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      ;;
  esac

  echo ""
}

# Test 1: Submission endpoint
test_endpoint \
  "Submission Created" \
  "/api/webhooks/submission" \
  '{
    "eventType": "submission_created",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "assetId": "test-asset-456",
      "version": 1,
      "assetUrl": "https://example.com/asset.mp4",
      "note": "Test submission",
      "submittedAt": "2026-02-07T15:00:00Z",
      "submittedBy": "test-user-789"
    }
  }'

# Test 2: Status change endpoint
test_endpoint \
  "Status Changed" \
  "/api/webhooks/status-change" \
  '{
    "eventType": "status_changed",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "oldStatus": "pending",
      "newStatus": "accepted",
      "changedBy": "test-user-789"
    }
  }'

# Test 3: Review decision endpoint
test_endpoint \
  "Review Decision" \
  "/api/webhooks/review-decision" \
  '{
    "eventType": "review_decision",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "assetId": "test-asset-456",
      "decision": "approved",
      "feedback": "Great work!",
      "reviewerType": "agency",
      "reviewedBy": "admin-user"
    }
  }'

# Test 4: Post submitted endpoint
test_endpoint \
  "Post Submitted" \
  "/api/webhooks/post-submitted" \
  '{
    "eventType": "post_submitted",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "postUrl": "https://tiktok.com/@user/video/123456789",
      "platform": "tiktok",
      "submittedAt": "2026-02-07T15:00:00Z",
      "submittedBy": "test-user-789"
    }
  }'

# Test 5: Campaign completed endpoint
test_endpoint \
  "Campaign Completed" \
  "/api/webhooks/campaign-completed" \
  '{
    "eventType": "campaign_completed",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "status": "completed",
      "completedAt": "2026-02-07T15:00:00Z"
    }
  }'

# Test 6: Verification completed endpoint
test_endpoint \
  "Verification Completed" \
  "/api/webhooks/verification-completed" \
  '{
    "eventType": "verification_completed",
    "timestamp": "2026-02-07T15:00:00Z",
    "data": {
      "entryId": "test-entry-123",
      "verificationStatus": "verified",
      "soundVerified": true,
      "briefCompliance": true,
      "engagementVerified": true
    }
  }'

echo "======================================"
echo "Test Summary"
echo "======================================"
echo ""
echo "Review the results above to determine:"
echo "1. Which endpoints exist on DTTracker"
echo "2. Which endpoints need payload format adjustments"
echo "3. Whether API key is valid"
echo ""
echo "Next steps:"
echo "- If all 401: Check DTTRACKER_API_KEY is correct"
echo "- If all 404: DTTracker hasn't implemented endpoints yet"
echo "- If 400/422: Adjust payload format to match DTTracker's expectations"
echo "- If 200/201: Integration is ready!"
echo ""
