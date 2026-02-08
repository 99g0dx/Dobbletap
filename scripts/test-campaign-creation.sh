#!/bin/bash
# Test campaign_created webhook

set -e

echo "========================================="
echo "Test campaign_created Webhook"
echo "========================================="
echo ""

ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldHdyb3dwbGxua3VjeXhvb2pwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1MzA4MDEsImV4cCI6MjA4NDEwNjgwMX0.kQceGyBrsZr5OCo8zD0Xs4VvLNKH7YaDAdU9M7wmh9c"

PAYLOAD='{
  "eventType": "campaign_created",
  "timestamp": "2026-02-07T10:00:00Z",
  "data": {
    "activation_id": "be6502a1-9161-4eee-9f5c-9f422517df1e",
    "title": "Test Campaign for Offer Testing",
    "brand": "Test Brand",
    "platform": "tiktok",
    "deliverable": "Create a fun TikTok video showcasing our product",
    "compensation": 50000,
    "deadline": "2026-02-28T23:59:59Z"
  }
}'

echo "Sending campaign_created webhook..."
echo "$PAYLOAD" | jq '.'
echo ""

RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST \
  "https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/make-server-8061e72e/webhooks/dttracker" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ANON_KEY" \
  -d "$PAYLOAD")

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE:/d')

echo "Response (HTTP $HTTP_CODE):"
echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
echo ""

if [ "$HTTP_CODE" = "200" ]; then
  echo "✅ Webhook delivered"

  # Verify campaign was created
  echo ""
  echo "Verifying campaign in database..."
  VERIFY=$(curl -s "https://qetwrowpllnkucyxoojp.supabase.co/rest/v1/campaigns?source_campaign_id=eq.be6502a1-9161-4eee-9f5c-9f422517df1e" \
    -H "apikey: $ANON_KEY" \
    -H "Authorization: Bearer $ANON_KEY")

  echo "$VERIFY" | jq '.'

  if [ "$VERIFY" != "[]" ]; then
    echo ""
    echo "✅ Campaign successfully created!"
    CAMPAIGN_ID=$(echo "$VERIFY" | grep -o '"campaign_id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "Campaign ID: $CAMPAIGN_ID"
    echo ""
    echo "Now you can test the offer_sent webhook:"
    echo "./scripts/debug-offer-simple.sh"
  else
    echo ""
    echo "❌ Campaign not found in database after webhook"
    echo "Check edge function logs for errors"
  fi
else
  echo "❌ Webhook failed"
fi
