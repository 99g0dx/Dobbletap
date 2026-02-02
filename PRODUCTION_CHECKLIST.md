# Production readiness checklist

Use this list before launching the webapp to production.

## 1. Environment & config

- [ ] **Production env vars** — Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting platform (e.g. Vercel → Project → Settings → Environment Variables). Do not commit `.env` (it is in `.gitignore`).
- [ ] **Build** — Run `npm run build` locally and fix any errors. Output is `build/` (Vite `outDir` matches `vercel.json`).

## 2. Database (Supabase)

- [ ] **Migrations** — All migrations in `supabase/migrations/` applied to the production DB: `supabase link --project-ref <ref>` then `supabase db push`, or run each `.sql` in the Dashboard SQL Editor in filename order.
- [ ] **RLS** — Confirm row-level security policies are correct; no overly permissive public INSERT/UPDATE where only authenticated users should act.
- [ ] **Storage** — Create a `proofs` bucket in Supabase Storage and set policies (authenticated uploads or signed URLs). See README.
- [ ] **Seeds** — Decide whether to run demo/seed RPCs in production; if not, avoid or restrict them (e.g. admin-only or disabled in prod).

## 3. Edge function

- [ ] **Deploy** — Deploy the function:  
  `supabase functions deploy make-server-8061e72e`  
  (Use `--no-verify-jwt` only if the function verifies JWT internally for some routes.)
- [ ] **Secrets** — In Supabase Dashboard → Edge Functions → `make-server-8061e72e` → Secrets, set:
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `PAYSTACK_SECRET_KEY`
  - `FRONTEND_URL` (production app URL) if the function uses it.
  - `ADMIN_EMAIL` — email of the admin account (for admin routes).
  - `ADMIN_BAN_DURATION` (optional) — e.g. `876000h` for Auth ban duration when banning users.
- [ ] **Admin migrations** — If using admin controls, run `20260205000000_admin_profiles_controls.sql` and `20260205000001_admin_send_offer.sql` (in order).
- [ ] **Paystack webhook** — In Paystack Dashboard, set webhook URL to:  
  `https://<your-project-ref>.supabase.co/functions/v1/make-server-8061e72e/payments/paystack/webhook`  
  Ensure the function has `PAYSTACK_SECRET_KEY` set so signature verification succeeds.

## 4. Frontend

- [ ] **Title / meta** — `index.html` has product title "Dobble Tap" and a meta description; update if you use a different product name.
- [ ] **SPA fallback** — `vercel.json` rewrites all routes to `/index.html`; if you use another host, configure the same SPA fallback for `/join/*`, `/f/*`, etc.

## 5. Security & auth

- [ ] **Anon key only in frontend** — Only `VITE_SUPABASE_ANON_KEY` is in the frontend; the service role key must stay in Edge Function secrets only.
- [ ] **Test withdrawal** — The "Test withdrawal" option in Wallet → Withdraw is hidden in production builds (`import.meta.env.PROD`). Do not re-enable it in prod.
- [ ] **Console logs** — Production builds strip `console` and `debugger` via Vite/esbuild; no extra step needed.

## 6. Payments (Paystack)

- [ ] **Live keys** — Use live Paystack keys in production (secret in Edge Function secrets).
- [ ] **Webhook** — URL set correctly (see Edge function above); handler verifies signature and is idempotent for retries.

## 7. Deployment (e.g. Vercel)

- [ ] **Build command** — `npm run build` (or `vite build`).
- [ ] **Output directory** — `build` (matches `vite.config.ts` and `vercel.json`).
- [ ] **Env vars** — `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set for Production (and Preview if needed).

## 8. Post-launch checks

- [ ] **Auth** — Sign up, login, logout, and password reset on the production URL.
- [ ] **Share form** — As a brand user, click "Share form", get the link, open in incognito, submit; confirm the fan is created and the link uses the correct production origin.
- [ ] **Discover** — Confirm Discover shows agency and platform creators; brands/agencies can see the list.
- [ ] **Withdraw** — Run one small real withdrawal (or test mode) and confirm Paystack and webhook update the wallet/ledger correctly.
- [ ] **Referral** — Visit `/join/<code>`, sign up, and confirm the referral is applied and visible in the referrer’s profile.
- [ ] **Admin** — Log in as the `ADMIN_EMAIL` account, open the admin dashboard, and test ban/unban, force logout, and send offer to confirm the service-role flow.

## 9. Optional

- [ ] **Analytics** — Add analytics (e.g. Vercel Analytics, Plausible, or GA) if you need traffic/usage data.
- [ ] **Monitoring** — Use Supabase Dashboard for DB/API; consider error reporting (e.g. Sentry) for frontend or Edge Function.
- [ ] **Rate limiting** — Consider rate limits on sensitive endpoints (e.g. withdraw, community-form submit) if you expect abuse.
