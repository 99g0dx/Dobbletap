-- Clear all demo/test data while preserving user accounts and creator profiles.
-- Tables preserved: profiles, creators, wallets, agencies, bank_accounts,
--                   pricing_configs, platform_settings, creator_profiles,
--                   creator_social_accounts, managed_accounts, managed_creators,
--                   managed_creator_social_accounts, creator_memberships, community_forms

BEGIN;

-- TRUNCATE CASCADE handles FK ordering automatically.
-- All child rows referencing these tables are also removed.
TRUNCATE TABLE
  contest_entry_verification_results,
  sm_panel_verification_results,
  verification_jobs,
  workflow_events,
  post_metrics_snapshots,
  posts,
  assets,
  post_scrape_jobs,
  review_decisions,
  review_tokens,
  referral_commission_applied,
  brand_wallet_ledger,
  wallet_ledger,
  ledger_entries,
  withdrawal_requests,
  campaign_tokens,
  contest_entries,
  creator_campaigns,
  orders,
  creator_request_items,
  creator_requests,
  campaigns,
  dobble_tap_sync_queue,
  referrals,
  brand_fans,
  creator_favorites,
  creator_packages
CASCADE;

-- Reset brand wallet balances to zero (keep the wallet rows)
UPDATE brand_wallets SET balance_ngn = 0, updated_at = NOW();

COMMIT;
