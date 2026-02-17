#!/usr/bin/env bash
# Test the auth-send-email Edge Function from the terminal.
# Requires: SEND_EMAIL_HOOK_SECRET (from Supabase Dashboard → Auth → Hooks → Send Email → copy secret)
# Usage: SEND_EMAIL_HOOK_SECRET='v1,whsec_...' ./scripts/test-auth-send-email.sh [your@email.com]

set -e
FUNCTION_URL="${AUTH_SEND_EMAIL_URL:-https://qetwrowpllnkucyxoojp.supabase.co/functions/v1/auth-send-email}"
EMAIL="${1:-test@example.com}"

if [[ -z "${SEND_EMAIL_HOOK_SECRET}" ]]; then
  echo "Error: SEND_EMAIL_HOOK_SECRET is not set."
  echo "Get it from: Supabase Dashboard → Authentication → Hooks → Send Email → (copy the secret)"
  echo "Usage: SEND_EMAIL_HOOK_SECRET='v1,whsec_...' $0 [your@email.com]"
  exit 1
fi

# Minimal payload matching what Supabase Auth sends (Bearer path). Link will not work for real auth.
BODY=$(cat <<EOF
{
  "user": { "email": "$EMAIL" },
  "email_data": {
    "token": "test-token",
    "token_hash": "test-token-hash",
    "redirect_to": "https://dobbletap.com",
    "email_action_type": "recovery",
    "site_url": "https://dobbletap.com"
  }
}
EOF
)

echo "POST $FUNCTION_URL"
echo "To: $EMAIL"
echo "Type: recovery (reset password)"
echo "---"
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$FUNCTION_URL" \
  -H "Authorization: Bearer $SEND_EMAIL_HOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d "$BODY")
HTTP_BODY=$(echo "$RESPONSE" | head -n -1)
HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)

echo "HTTP $HTTP_CODE"
echo "$HTTP_BODY" | jq . 2>/dev/null || echo "$HTTP_BODY"

if [[ "$HTTP_CODE" -eq 200 ]]; then
  echo "---"
  echo "OK. Check inbox for $EMAIL (and Edge Function invocations in Dashboard)."
else
  exit 1
fi
