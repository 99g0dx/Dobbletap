# Admin setup runbook

Use this to run admin migrations, deploy the Edge function, set secrets, and test the admin dashboard.

---

## 1. Run admin migrations

### Option A: Supabase Dashboard (no CLI login)

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → your project → **SQL Editor** → **New query**.
2. Run **first** migration: copy the contents of `supabase/migrations/20260205000000_admin_profiles_controls.sql` into the editor and click **Run**.
3. Run **second** migration: new query, copy the contents of `supabase/migrations/20260205000001_admin_send_offer.sql` and click **Run**.

### Option B: Supabase CLI

From the project root (after `supabase login` and `supabase link --project-ref <your-ref>`):

```bash
supabase db push
```

This applies all pending migrations, including the two admin ones.

---

## 2. Redeploy the Edge function

From the project root:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy make-server-8061e72e --no-verify-jwt
```

Use your project ref from Dashboard → Project Settings → General.

---

## 3. Set Edge Function secrets

### Option A: Dashboard

1. Dashboard → **Edge Functions** → **make-server-8061e72e** → **Secrets** (or **Settings**).
2. Add:
   - **ADMIN_EMAIL** = your admin account email (e.g. the one you use to log in as admin).
   - **ADMIN_BAN_DURATION** (optional) = e.g. `876000h` for ban duration when banning users.

### Option B: CLI

```bash
supabase secrets set ADMIN_EMAIL=your-admin@example.com
supabase secrets set ADMIN_BAN_DURATION=876000h
```

---

## 4. Test the admin dashboard

1. **Log in** to the app with the same email you set as **ADMIN_EMAIL**.
2. Open the **Admin** area (e.g. `/admin` or the Admin entry in the app nav).
3. **Users list:** Confirm you see the users table with Ban / Unban / Force logout / Delete actions.
4. **Ban:** Click Ban on a test user (use a secondary account). That user should be signed out within ~15s and unable to log in until unbanned.
5. **Unban:** Click Unban on that user; they should be able to log in again.
6. **Force logout:** Click Force logout on a user; they should be signed out on their next 15s poll (no ban).
7. **Send offer:** Pick a campaign from the list, enter a creator email and rate, (optionally) deadline, submit. Confirm the creator gets the offer (e.g. in their Campaigns/offers).

---

## Troubleshooting

- **"Unauthorized" on admin routes:** Ensure **ADMIN_EMAIL** matches the logged-in user’s email (case-insensitive).
- **Migrations fail:** If columns or objects already exist, the migrations use `IF NOT EXISTS` / `CREATE OR REPLACE`; re-running is safe. Fix any other errors shown in the SQL Editor.
- **Function not found after deploy:** Wait a minute and try again; check Dashboard → Edge Functions that **make-server-8061e72e** is listed.
