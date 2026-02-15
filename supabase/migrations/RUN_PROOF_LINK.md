# Apply proof_link migration

If you see **"column creator_campaigns.proof_link does not exist"**, the migration hasn’t been applied yet.

## Option 1: Supabase Dashboard (recommended)

1. Open your project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **SQL Editor**.
3. Run this SQL:

```sql
-- SM Panel: allow story/link proof in addition to screenshot.
ALTER TABLE creator_campaigns
  ADD COLUMN IF NOT EXISTS proof_link TEXT;

COMMENT ON COLUMN creator_campaigns.proof_link IS 'Optional link proof for SM panel (e.g. story URL).';
```

4. Click **Run**. Then refresh the app and click **Try again**.

## Option 2: Supabase CLI

From the project root, with the project linked:

```bash
supabase db push
```

Or run the migration file:

```bash
supabase db execute -f supabase/migrations/20260301000001_sm_panel_proof_link.sql
```
