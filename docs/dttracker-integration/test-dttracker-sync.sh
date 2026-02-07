#!/bin/bash
# Test DTTracker sync integration
# Usage: ./test-dttracker-sync.sh

set -e

PROJECT_REF="qetwrowpllnkucyxoojp"
BASE_URL="https://${PROJECT_REF}.supabase.co/functions/v1/make-server-8061e72e"

echo "======================================"
echo "DTTracker Sync Integration Test"
echo "======================================"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Check if edge function is reachable
echo "Test 1: Edge Function Connectivity"
echo "-----------------------------------"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/health" 2>&1 || echo "000")
if [ "$RESPONSE" = "404" ] || [ "$RESPONSE" = "200" ]; then
  echo -e "${GREEN}✓${NC} Edge function is reachable (HTTP $RESPONSE)"
else
  echo -e "${RED}✗${NC} Edge function not reachable (HTTP $RESPONSE)"
fi
echo ""

# Test 2: Get CRON_SECRET for testing
echo "Test 2: Checking Secrets"
echo "------------------------"
CRON_SECRET=$(supabase secrets list --project-ref "$PROJECT_REF" 2>/dev/null | grep CRON_SECRET | awk '{print $1}')
if [ -n "$CRON_SECRET" ]; then
  echo -e "${GREEN}✓${NC} CRON_SECRET is configured"
else
  echo -e "${RED}✗${NC} CRON_SECRET is not configured"
fi

DTTRACKER_URL=$(supabase secrets list --project-ref "$PROJECT_REF" 2>/dev/null | grep DTTRACKER_API_URL | awk '{print $1}')
if [ -n "$DTTRACKER_URL" ]; then
  echo -e "${GREEN}✓${NC} DTTRACKER_API_URL is configured"
else
  echo -e "${RED}✗${NC} DTTRACKER_API_URL is not configured"
fi

DTTRACKER_KEY=$(supabase secrets list --project-ref "$PROJECT_REF" 2>/dev/null | grep DTTRACKER_API_KEY | awk '{print $1}')
if [ -n "$DTTRACKER_KEY" ]; then
  echo -e "${GREEN}✓${NC} DTTRACKER_API_KEY is configured"
else
  echo -e "${RED}✗${NC} DTTRACKER_API_KEY is not configured"
fi
echo ""

# Test 3: Test sync queue status endpoint (requires admin auth or CRON_SECRET)
echo "Test 3: Sync Queue Status Endpoint"
echo "-----------------------------------"
# Note: This will fail without proper auth, but we can check the error
QUEUE_RESPONSE=$(curl -s "${BASE_URL}/sync/queue-status" 2>&1)
echo "Response: $QUEUE_RESPONSE"

if echo "$QUEUE_RESPONSE" | grep -q "Unauthorized"; then
  echo -e "${YELLOW}⚠${NC}  Endpoint requires authentication (expected)"
elif echo "$QUEUE_RESPONSE" | grep -q "pending\|completed\|failed"; then
  echo -e "${GREEN}✓${NC} Sync queue endpoint is working"
else
  echo -e "${YELLOW}⚠${NC}  Unexpected response: $QUEUE_RESPONSE"
fi
echo ""

# Test 4: Test process-queue endpoint with CRON_SECRET
echo "Test 4: Process Queue Endpoint (with auth)"
echo "-------------------------------------------"
# We need the actual CRON_SECRET value, which we can't retrieve via CLI
# So we'll just test if the endpoint responds
PROCESS_RESPONSE=$(curl -s -X POST \
  -H "x-cron-secret: test-secret" \
  "${BASE_URL}/sync/process-queue" 2>&1)

if echo "$PROCESS_RESPONSE" | grep -q "Unauthorized"; then
  echo -e "${YELLOW}⚠${NC}  Requires valid CRON_SECRET (expected if not authenticated)"
elif echo "$PROCESS_RESPONSE" | grep -q "processed\|failed\|skipped"; then
  echo -e "${GREEN}✓${NC} Process queue endpoint is working"
else
  echo "Response: $PROCESS_RESPONSE"
  echo -e "${YELLOW}⚠${NC}  Endpoint may need proper authentication"
fi
echo ""

# Test 5: Check GitHub Actions workflow
echo "Test 5: GitHub Actions Cron Workflow"
echo "-------------------------------------"
if [ -f ".github/workflows/sync-queue.yml" ]; then
  echo -e "${GREEN}✓${NC} Workflow file exists: .github/workflows/sync-queue.yml"
  echo "   Schedule: Every 5 minutes (*/5 * * * *)"

  # Check if required secrets are documented
  if grep -q "CRON_SECRET" .github/workflows/sync-queue.yml; then
    echo -e "${GREEN}✓${NC} Workflow uses CRON_SECRET"
  fi
  if grep -q "SUPABASE_PROJECT_REF" .github/workflows/sync-queue.yml; then
    echo -e "${GREEN}✓${NC} Workflow uses SUPABASE_PROJECT_REF"
  fi
else
  echo -e "${RED}✗${NC} Workflow file not found"
fi
echo ""

# Summary
echo "======================================"
echo "Test Summary"
echo "======================================"
echo ""
echo "Next steps to verify full integration:"
echo "1. Set GitHub repository secrets:"
echo "   - CRON_SECRET (from Supabase secrets)"
echo "   - SUPABASE_PROJECT_REF = qetwrowpllnkucyxoojp"
echo ""
echo "2. Check DTTracker API is accessible:"
echo "   - Run: curl -I https://ucbueapoexnxhttynfzy.supabase.co/functions/v1"
echo ""
echo "3. Monitor Edge Function logs:"
echo "   - https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/functions/make-server-8061e72e/logs"
echo ""
echo "4. Check sync queue database:"
echo "   - Run SQL: SELECT COUNT(*), status FROM dobble_tap_sync_queue GROUP BY status;"
echo ""
