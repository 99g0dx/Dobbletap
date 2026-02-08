#!/bin/bash

# Get the JWT token from the logged-in user
# First, let's get the session from Supabase

echo "Testing creator quote endpoint..."
echo ""

# Your JWT token (get this from the browser's localStorage or network tab)
# For now, let's try to extract it from the .env
SUPABASE_URL="https://qetwrowpllnkucyxoojp.supabase.co"
REQUEST_ITEM_ID="b496e1e8-aaa1-4d00-89ab-9dd920bb91e5"

# We need a valid JWT token - let's prompt for it
read -p "Paste your JWT token from the browser (from localStorage or network tab): " JWT_TOKEN

echo ""
echo "Making request to endpoint..."
echo ""

curl -v \
  -X POST \
  "${SUPABASE_URL}/functions/v1/make-server-8061e72e/creator-requests/${REQUEST_ITEM_ID}/respond" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -d '{
    "status": "accepted",
    "quoted_amount": 50000,
    "response_message": "Test quote from curl"
  }'

echo ""
echo ""
echo "Request completed!"
