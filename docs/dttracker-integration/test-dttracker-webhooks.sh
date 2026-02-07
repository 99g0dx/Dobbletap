#!/bin/bash
# Test DTTracker webhook endpoints (updated with production URLs)
# Usage: ./test-dttracker-webhooks.sh

set -e

DTTRACKER_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1"
DTTRACKER_KEY="617f081fbbdbf7978a7c607fc4c9769cd882abf82af6dc52b9d1a9fe70fea655"

echo "======================================"
echo "Testing DTTracker Production Webhooks"
echo "======================================"
echo ""
echo "Base URL: $DTTRACKER_URL"
echo "API Key: ${DTTRACKER_KEY:0:20}..."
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
      ;;
    401|403)
      echo -e "${RED}✗${NC} AUTHENTICATION FAILED (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      echo "   → Check SYNC_API_KEY"
      ;;
    404)
      echo -e "${RED}✗${NC} ENDPOINT NOT FOUND (HTTP $HTTP_CODE)"
      echo "Response: $BODY"
      echo "   → DTTracker may use different endpoint path"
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

# Test 1: Submission webhook
test_endpoint \
  "Submission Created" \
  "/dobbletap-webhook-submission" \
  '{
    "eventType": "submission_created",
    "timestamp": "2026-02-07T16:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "assetId": "test-asset-456",
      "version": 1,
      "assetUrl": "https://example.com/video.mp4",
      "note": "Production test",
      "submittedAt": "2026-02-07T16:00:00Z",
      "submittedBy": "test-user-789"
    }
  }'

# Test 2: Status change webhook
test_endpoint \
  "Status Changed" \
  "/dobbletap-webhook-status-change" \
  '{
    "eventType": "status_changed",
    "timestamp": "2026-02-07T16:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "oldStatus": "pending",
      "newStatus": "accepted",
      "changedBy": "test-user-789"
    }
  }'

# Test 3: Review decision webhook
test_endpoint \
  "Review Decision" \
  "/dobbletap-webhook-review-decision" \
  '{
    "eventType": "review_decision",
    "timestamp": "2026-02-07T16:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "assetId": "test-asset-456",
      "decision": "approved",
      "feedback": "Production test",
      "reviewerType": "agency",
      "reviewedBy": "admin-user"
    }
  }'

# Test 4: Post submitted webhook
test_endpoint \
  "Post Submitted" \
  "/dobbletap-webhook-post-submitted" \
  '{
    "eventType": "post_submitted",
    "timestamp": "2026-02-07T16:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "postUrl": "https://tiktok.com/@user/video/123456789",
      "platform": "tiktok",
      "submittedAt": "2026-02-07T16:00:00Z",
      "submittedBy": "test-user-789"
    }
  }'

# Test 5: Campaign completed webhook
test_endpoint \
  "Campaign Completed" \
  "/dobbletap-webhook-campaign-completed" \
  '{
    "eventType": "campaign_completed",
    "timestamp": "2026-02-07T16:00:00Z",
    "data": {
      "creatorCampaignId": "test-campaign-123",
      "status": "completed",
      "completedAt": "2026-02-07T16:00:00Z"
    }
  }'

# Test 6: Verification completed webhook
test_endpoint \
  "Verification Completed" \
  "/dobbletap-webhook-verification-completed" \
  '{
    "eventType": "verification_completed",
    "timestamp": "2026-02-07T16:00:00Z",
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
echo "If all tests show ✓ SUCCESS, the integration is ready!"
echo ""
echo "Next steps:"
echo "1. If endpoints return 404, check with DTTracker team for correct endpoint paths"
echo "2. If 401, verify SYNC_API_KEY is correct"
echo "3. If 200 OK, update Supabase secrets and redeploy edge function"
echo ""
