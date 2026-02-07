#!/bin/bash
# Setup Verification Script for Dobble Tap
# Checks if migrations, storage, and edge function are properly configured

set -e

echo "🔍 Dobble Tap Setup Verification"
echo "=================================="
echo ""

ERRORS=0
WARNINGS=0

# Check Supabase CLI
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not installed"
    ERRORS=$((ERRORS + 1))
else
    echo "✅ Supabase CLI installed"
fi

# Check if logged in
if supabase projects list &> /dev/null 2>&1; then
    echo "✅ Logged in to Supabase"
else
    echo "⚠️  Not logged in to Supabase (run: supabase login)"
    WARNINGS=$((WARNINGS + 1))
fi

# Check migrations directory
if [ -d "supabase/migrations" ]; then
    MIGRATION_COUNT=$(find supabase/migrations -name "*.sql" -type f | wc -l | tr -d ' ')
    echo "✅ Found $MIGRATION_COUNT migration files"
else
    echo "❌ supabase/migrations directory not found"
    ERRORS=$((ERRORS + 1))
fi

# Check edge function directory
if [ -d "supabase/functions/make-server-8061e72e" ]; then
    echo "✅ Edge function directory exists"
    if [ -f "supabase/functions/make-server-8061e72e/index.ts" ]; then
        echo "✅ Edge function index.ts found"
    else
        echo "⚠️  Edge function index.ts not found"
        WARNINGS=$((WARNINGS + 1))
    fi
else
    echo "❌ Edge function directory not found"
    ERRORS=$((ERRORS + 1))
fi

# Check .env.example
if [ -f ".env.example" ]; then
    echo "✅ .env.example found"
else
    echo "⚠️  .env.example not found"
    WARNINGS=$((WARNINGS + 1))
fi

# Check if .env exists (optional, might not be committed)
if [ -f ".env" ]; then
    echo "✅ .env file exists"
    if grep -q "VITE_SUPABASE_URL" .env && grep -q "VITE_SUPABASE_ANON_KEY" .env; then
        echo "✅ .env contains required frontend variables"
    else
        echo "⚠️  .env missing required frontend variables"
        WARNINGS=$((WARNINGS + 1))
    fi
else
    echo "⚠️  .env file not found (create from .env.example)"
    WARNINGS=$((WARNINGS + 1))
fi

# Check DTTracker sync file
if [ -f "supabase/functions/_shared/dobble-tap-sync.ts" ]; then
    echo "✅ DTTracker sync module found"
else
    echo "⚠️  DTTracker sync module not found"
    WARNINGS=$((WARNINGS + 1))
fi

echo ""
echo "=================================="
echo "Summary:"
echo "  Errors: $ERRORS"
echo "  Warnings: $WARNINGS"
echo ""

if [ $ERRORS -eq 0 ]; then
    echo "✅ Basic setup looks good!"
    echo ""
    echo "Next steps:"
    echo "1. Run migrations: ./scripts/setup-migrations.sh"
    echo "2. Create 'proofs' storage bucket in Supabase Dashboard"
    echo "3. Deploy edge function: ./scripts/deploy-edge-function.sh"
    echo "4. Set edge function secrets in Supabase Dashboard"
    echo "5. Configure Paystack webhook"
    exit 0
else
    echo "❌ Please fix the errors above before proceeding"
    exit 1
fi
