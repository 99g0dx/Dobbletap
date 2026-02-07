#!/bin/bash
# Update DTTracker secrets with production values
# Usage: ./scripts/update-dttracker-secrets.sh

set -e

PROJECT_REF="qetwrowpllnkucyxoojp"

echo "🔐 Updating DTTracker Secrets to Production Values"
echo "===================================================="
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed."
    echo "   Install it from: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "Setting DTTracker production secrets for project: $PROJECT_REF"
echo ""

# Set DTTRACKER_API_URL (base URL - endpoints will be appended)
supabase secrets set DTTRACKER_API_URL="https://ucbueapoexnxhttynfzy.supabase.co/functions/v1" --project-ref "$PROJECT_REF"
echo "✅ Set DTTRACKER_API_URL"

# Set DTTRACKER_API_KEY (use the SYNC_API_KEY provided by DTTracker)
supabase secrets set DTTRACKER_API_KEY="617f081fbbdbf7978a7c607fc4c9769cd882abf82af6dc52b9d1a9fe70fea655" --project-ref "$PROJECT_REF"
echo "✅ Set DTTRACKER_API_KEY (production SYNC_API_KEY)"

echo ""
echo "✅ DTTracker secrets updated successfully!"
echo ""
echo "🔍 DTTracker webhook endpoints should be at:"
echo "   - /dobbletap-webhook-submission"
echo "   - /dobbletap-webhook-status-change"
echo "   - /dobbletap-webhook-review-decision"
echo "   - /dobbletap-webhook-post-submitted"
echo "   - /dobbletap-webhook-campaign-completed"
echo "   - /dobbletap-webhook-verification-completed"
echo ""
echo "Next steps:"
echo "1. Update endpoint mappings in dobble-tap-sync.ts if needed"
echo "2. Test webhooks: ./docs/dttracker-integration/test-dttracker-webhooks.sh"
echo "3. Deploy edge function: supabase functions deploy make-server-8061e72e --no-verify-jwt"
echo "4. Monitor logs: https://supabase.com/dashboard/project/$PROJECT_REF/functions/make-server-8061e72e/logs"
echo ""
