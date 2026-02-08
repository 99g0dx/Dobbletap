#!/bin/bash
# Simple debug for offer_sent webhook

ACTIVATION_ID="be6502a1-9161-4eee-9f5c-9f422517df1e"
CREATOR_ID="29f99241-53d1-4f78-b9b0-2169f4a15a49"
ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c"

echo "=== DEBUG OFFER WEBHOOK ==="
echo ""

echo "1. Check if campaign exists:"
CAMPAIGN=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/campaigns?source_campaign_id=eq.$ACTIVATION_ID" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

echo "$CAMPAIGN"
echo ""

if [ "$CAMPAIGN" = "[]" ]; then
  echo "❌ PROBLEM: Campaign not found!"
  echo "The campaign with source_campaign_id=$ACTIVATION_ID doesn't exist in Dobbletap."
  echo ""
  echo "Solution: Campaign needs to be synced from DTTracker first."
  echo "Check if campaign was created via campaign_created webhook."
  exit 1
fi

echo "✅ Campaign exists"
CAMPAIGN_ID=$(echo "$CAMPAIGN" | grep -o '"campaign_id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Campaign ID: $CAMPAIGN_ID"
echo ""

echo "2. Check if creator exists:"
CREATOR=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creators?creator_id=eq.$CREATOR_ID" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY")

echo "$CREATOR"
echo ""

if [ "$CREATOR" = "[]" ]; then
  echo "❌ PROBLEM: Creator not found in creators table!"
  echo "The user exists in profiles but not in creators table."
  echo ""
  echo "Solution: User needs to complete creator onboarding."
  exit 1
fi

echo "✅ Creator exists"
echo ""

echo "3. Test webhook:"
RESPONSE=$(curl -s -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ANON_KEY" \
  -d "{
    \"eventType\": \"offer_sent\",
    \"timestamp\": \"$(date -u +"%Y-%m-%dT%H:%M:%SZ")\",
    \"data\": {
      \"activation_id\": \"$ACTIVATION_ID\",
      \"creator_id\": \"$CREATOR_ID\",
      \"amount\": 50000,
      \"deadline\": \"2026-02-14T23:59:59Z\"
    }
  }")

echo "$RESPONSE"
echo ""

if echo "$RESPONSE" | grep -q '"status":"ok"'; then
  echo "✅ SUCCESS!"
  echo ""
  echo "4. Verify in database:"
  VERIFY=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/creator_campaigns?creator_id=eq.$CREATOR_ID&campaign_id=eq.$CAMPAIGN_ID" \
    -H "apikey: $ANON_KEY" \
    -H "Authorization: Bearer $ANON_KEY")

  echo "$VERIFY"
else
  echo "❌ FAILED!"
  echo "Check edge function logs for details."
fi
