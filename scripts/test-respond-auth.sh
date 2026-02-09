#!/usr/bin/env bash
# Test creator-requests/:id/respond with different auth scenarios to reproduce 401.
# Usage: ./scripts/test-respond-auth.sh <request_item_id>
# Get request_item_id from creator_requests list (creator_request_items.id for a pending item).

set -e
SUPABASE_URL="${VITE_SUPABASE_URL:-https://qetwrowpllnkucyxoojp.supabase.co}"
ANON_KEY="${VITE_SUPABASE_ANON_KEY:-}"
REQUEST_ITEM_ID="${1:-}"

if [ -z "$REQUEST_ITEM_ID" ]; then
  echo "Usage: $0 <request_item_id>"
  echo "Example: $0 b0e45f39-2ea9-406c-99b2-4d011bd9dbd5"
  exit 1
fi

if [ -z "$ANON_KEY" ]; then
  echo "Set VITE_SUPABASE_ANON_KEY or SUPABASE_ANON_KEY (e.g. from .env)"
  exit 1
fi

URL="${SUPABASE_URL}/functions/v1/make-server-8061e72e/creator-requests/${REQUEST_ITEM_ID}/respond"
BODY='{"status":"accepted","quoted_amount":50000,"response_message":"Test from script"}'

echo "=== 1. No Authorization header (only apikey) ==="
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST "$URL" \
  -H "Content-Type: application/json" \
  -H "apikey: $ANON_KEY" \
  -d "$BODY"
echo ""

echo "=== 2. Authorization: Bearer <anon_key> ==="
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST "$URL" \
  -H "Content-Type: application/json" \
  -H "apikey: $ANON_KEY" \
  -H "Authorization: Bearer $ANON_KEY" \
  -d "$BODY"
echo ""

echo "=== 3. With valid user JWT (paste when prompted) ==="
read -p "Paste user JWT (or Enter to skip): " USER_JWT
if [ -n "$USER_JWT" ]; then
  curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST "$URL" \
    -H "Content-Type: application/json" \
    -H "apikey: $ANON_KEY" \
    -H "Authorization: Bearer $USER_JWT" \
    -d "$BODY"
  echo ""
else
  echo "Skipped."
fi

echo "Done. If 1 or 2 return 401, gateway requires a valid user JWT."
