#!/bin/bash
# Helper script to set edge function secrets via CLI
# Usage: ./scripts/set-secrets.sh

set -e

PROJECT_REF="qetwrowpllnkucyxoojp"

echo "🔐 Setting Edge Function Secrets"
echo "=================================="
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed."
    echo "   Install it from: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "⚠️  WARNING: This will set secrets for project: $PROJECT_REF"
read -p "Continue? (y/N): " CONFIRM
if [[ ! $CONFIRM =~ ^[Yy]$ ]]; then
    echo "Cancelled"
    exit 0
fi

echo ""
echo "ℹ️  Note: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are automatically"
echo "   provided by Supabase - no need to set them manually."
echo ""
echo "Setting custom secrets..."

# Set PAYSTACK_SECRET_KEY
supabase secrets set PAYSTACK_SECRET_KEY="sk_live_c5d807483c1d2701d8253645352701fccdfe6ae7" --project-ref "$PROJECT_REF"
echo "✅ Set PAYSTACK_SECRET_KEY"

echo ""
echo "✅ Paystack secret set successfully!"
echo ""
echo "ℹ️  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are automatically provided"
echo "   by Supabase - your edge function will have access to them."
echo ""
echo "Optional secrets you may want to set:"
echo "  - ADMIN_EMAIL (your admin account email)"
echo "  - FRONTEND_URL (your app URL)"
echo "  - CRON_SECRET (for sync queue processing)"
echo "  - APIFY_API_TOKEN (for post scraping)"
echo ""
echo "To set optional secrets, use:"
echo "  supabase secrets set SECRET_NAME=value --project-ref $PROJECT_REF"
