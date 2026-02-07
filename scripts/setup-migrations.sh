#!/bin/bash
# Migration Setup Script for Dobble Tap
# This script helps run all database migrations in the correct order

set -e

echo "🚀 Dobble Tap Migration Setup"
echo "================================"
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

# Get project ref
read -p "Enter your Supabase project ref (or press Enter to skip linking): " PROJECT_REF

if [ -n "$PROJECT_REF" ]; then
    echo "🔗 Linking to project: $PROJECT_REF"
    supabase link --project-ref "$PROJECT_REF"
    echo "✅ Project linked"
    echo ""
fi

# Count migrations
MIGRATION_COUNT=$(find supabase/migrations -name "*.sql" -type f | wc -l | tr -d ' ')
echo "📊 Found $MIGRATION_COUNT migration files"
echo ""

# List migrations in order
echo "📋 Migrations to be applied (in order):"
find supabase/migrations -name "*.sql" -type f | sort | nl
echo ""

# Confirm
read -p "Do you want to apply all migrations? (y/N): " CONFIRM
if [[ ! $CONFIRM =~ ^[Yy]$ ]]; then
    echo "❌ Migration cancelled"
    exit 0
fi

echo ""
echo "🔄 Applying migrations..."
supabase db push

echo ""
echo "✅ Migrations applied successfully!"
echo ""
echo "Next steps:"
echo "1. Create 'proofs' storage bucket in Supabase Dashboard"
echo "2. Deploy edge function: supabase functions deploy make-server-8061e72e --no-verify-jwt"
echo "3. Set edge function secrets (see PRODUCTION_CHECKLIST.md)"
