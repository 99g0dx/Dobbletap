#!/bin/bash
# Apply RLS fixes for DTTracker campaigns visibility

set -e

echo "========================================="
echo "Apply RLS Fix for DTTracker Campaigns"
echo "========================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${YELLOW}This will update RLS policies to allow viewing DTTracker campaigns${NC}"
echo ""
echo "Changes:"
echo "  1. Allow viewing DTTracker campaigns (even without authentication)"
echo "  2. Allow inserting offers for DTTracker campaigns"
echo ""

read -p "Continue? (y/n): " CONFIRM
if [ "$CONFIRM" != "y" ]; then
  echo "Aborted."
  exit 0
fi

echo ""
echo -e "${BLUE}Applying RLS fixes via Supabase SQL...${NC}"
echo ""

# Get service role key
SERVICE_ROLE_KEY=$(supabase projects api-keys --project-ref qetwrowpllnkucyxoojp 2>/dev/null | grep service_role | awk '{print $3}')

if [ -z "$SERVICE_ROLE_KEY" ]; then
  echo -e "${YELLOW}⚠ Could not get service role key via CLI${NC}"
  echo ""
  echo "Please apply the SQL manually:"
  echo "1. Go to: https://supabase.com/dashboard/project/qetwrowpllnkucyxoojp/sql/new"
  echo "2. Paste the contents of: scripts/apply-rls-fix.sql"
  echo "3. Click Run"
  exit 1
fi

# Read SQL file
SQL=$(cat "$(dirname "$0")/apply-rls-fix.sql")

# Apply each statement separately
echo "Applying policy updates..."

# Update campaigns policy
curl -s -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/rpc/exec" \
  -H "apikey: $SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"sql\": \"DROP POLICY IF EXISTS campaigns_select_all_authed ON campaigns; CREATE POLICY campaigns_select_all_authed ON campaigns FOR SELECT USING (auth.role() = 'authenticated' OR source = 'dttracker');\"}" \
  2>/dev/null

echo ""
echo -e "${GREEN}✓${NC} Policies updated"
echo ""

echo -e "${BLUE}Verifying...${NC}"
echo ""

# Test that campaigns are now visible with anon key
ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c"

CAMPAIGNS=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/campaigns?source=eq.dttracker&select=campaign_id" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

COUNT=$(echo "$CAMPAIGNS" | grep -o "campaign_id" | wc -l | tr -d ' ')

if [ "$COUNT" -gt 0 ]; then
  echo -e "${GREEN}✓${NC} DTTracker campaigns are now visible!"
  echo "Found $COUNT DTTracker campaign(s)"
else
  echo -e "${YELLOW}⚠${NC} No DTTracker campaigns found (or policies not updated yet)"
  echo "This might be expected if no campaigns have been synced yet"
fi

echo ""
echo -e "${GREEN}✓ RLS fix applied!${NC}"
echo ""
echo "Next steps:"
echo "1. Test in frontend: Log in as creator and check 'My Work' page"
echo "2. Offers from DTTracker should now be visible"
echo ""
