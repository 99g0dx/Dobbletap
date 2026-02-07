#!/bin/bash
# Set DTTracker secrets for edge function
# Usage: ./scripts/set-dttracker-secrets.sh

set -e

PROJECT_REF="qetwrowpllnkucyxoojp"

echo "🔐 Setting DTTracker Secrets"
echo "============================"
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed."
    echo "   Install it from: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "Setting DTTracker secrets for project: $PROJECT_REF"
echo ""

# Set DTTRACKER_API_URL
supabase secrets set DTTRACKER_API_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1" --project-ref "$PROJECT_REF"
echo "✅ Set DTTRACKER_API_URL"

# Set DTTRACKER_API_KEY
supabase secrets set DTTRACKER_API_KEY="8f1e2f41a4f31059bfd8f35c7e1c72dceb324829e3a9ba49138a8fcf4fd46f0e" --project-ref "$PROJECT_REF"
echo "✅ Set DTTRACKER_API_KEY"

echo ""
echo "✅ DTTracker secrets set successfully!"
echo ""
echo "Next steps:"
echo "1. Deploy edge function: supabase functions deploy make-server-8061e72e --no-verify-jwt"
echo "2. Test sync: Check edge function logs after processing a withdrawal"
echo "3. Verify sync queue: GET /sync/queue-status"
