#!/bin/bash
# Edge Function Deployment Script for Dobble Tap

set -e

echo "🚀 Deploying Dobble Tap Edge Function"
echo "======================================="
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed."
    echo "   Install it from: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "✅ Supabase CLI found"
echo ""

# Check if user is logged in
if ! supabase projects list &> /dev/null; then
    echo "⚠️  Not logged in to Supabase. Please run: supabase login"
    exit 1
fi

echo "✅ Logged in to Supabase"
echo ""

# Check if project is linked
if [ ! -f ".supabase/config.toml" ]; then
    read -p "Project not linked. Enter your Supabase project ref: " PROJECT_REF
    if [ -z "$PROJECT_REF" ]; then
        echo "❌ Project ref required"
        exit 1
    fi
    supabase link --project-ref "$PROJECT_REF"
    echo "✅ Project linked"
    echo ""
fi

# Deploy function
echo "📦 Deploying edge function: make-server-8061e72e"
echo ""

supabase functions deploy make-server-8061e72e --no-verify-jwt

echo ""
echo "✅ Edge function deployed successfully!"
echo ""
echo "⚠️  IMPORTANT: Set the following secrets in Supabase Dashboard:"
echo "   - SUPABASE_URL"
echo "   - SUPABASE_SERVICE_ROLE_KEY"
echo "   - PAYSTACK_SECRET_KEY"
echo "   - ADMIN_EMAIL (optional, defaults to solomonidrissu@gmail.com)"
echo "   - FRONTEND_URL (optional)"
echo "   - APIFY_API_TOKEN (for post scraping)"
echo "   - CRON_SECRET (REQUIRED for sync queue processing)"
echo ""
echo "   DTTracker secrets (REQUIRED for sync):"
echo "   - DTTRACKER_API_URL"
echo "   - DTTRACKER_API_KEY"
echo "   - DTTRACKER_WEBHOOK_SECRET"
echo ""
echo "📋 New sync endpoints deployed:"
echo "   - POST /sync/contest-entry-submitted"
echo "   - POST /sync/contest-entry-status-change"
echo "   - POST /sync/process-queue (for cron)"
echo "   - GET /sync/queue-status"
echo ""
echo "📚 Next steps:"
echo "   1. Run migrations: supabase db push"
echo "   2. Set up cron job (see DEPLOYMENT_GUIDE.md)"
echo "   3. Test sync endpoints (see DEPLOYMENT_GUIDE.md)"
echo ""
