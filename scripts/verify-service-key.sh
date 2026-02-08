#!/bin/bash
# Verify Supabase Service Role Key

echo "========================================"
echo "Service Role Key Verification"
echo "========================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Check if key is set
if [ -z "$SUPABASE_SERVICE_ROLE_KEY" ]; then
  echo -e "${RED}❌ SUPABASE_SERVICE_ROLE_KEY is not set${NC}"
  echo ""
  echo "Set it with:"
  echo "  export SUPABASE_SERVICE_ROLE_KEY=\"your-key-here\""
  echo ""
  echo "Get your key from:"
  echo "  https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/settings/api"
  echo ""
  echo "See: ./scripts/get-service-key.md for detailed instructions"
  exit 1
fi

echo -e "${BLUE}✓${NC} Environment variable is set"
echo ""

# Check key format
if [[ ! $SUPABASE_SERVICE_ROLE_KEY =~ ^eyJ ]]; then
  echo -e "${RED}❌ Key doesn't look like a JWT (should start with 'eyJ')${NC}"
  echo "Current value: ${SUPABASE_SERVICE_ROLE_KEY:0:20}..."
  exit 1
fi

echo -e "${BLUE}✓${NC} Key format looks correct"
echo ""

# Test key with API call
echo "Testing key with Supabase API..."
RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
  "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creators?limit=1" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY")

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" = "200" ]; then
  echo -e "${GREEN}✓${NC} Key is valid! (HTTP 200)"
  echo ""
  echo -e "${GREEN}✅ Your service role key is working correctly!${NC}"
  echo ""
  echo "You can now run:"
  echo "  ./scripts/bulk-sync-all-creators.sh"
  echo ""
elif [ "$HTTP_CODE" = "401" ]; then
  echo -e "${RED}❌ Authentication failed (HTTP 401)${NC}"
  echo ""
  echo "This means:"
  echo "  1. The key is incorrect or expired"
  echo "  2. You might be using the 'anon' key instead of 'service_role' key"
  echo ""
  echo "Get the correct key from:"
  echo "  https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/settings/api"
  echo ""
  echo "Look for: 'service_role' secret (NOT 'anon' public)"
  echo ""
  exit 1
else
  echo -e "${RED}❌ Unexpected response (HTTP $HTTP_CODE)${NC}"
  echo "Response: $BODY"
  exit 1
fi
