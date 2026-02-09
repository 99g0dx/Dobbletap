# Cancel-out: 401 on creator-requests respond

Use a **backend proxy** and **auth-variant script** to pinpoint where the 401 comes from.

---

## Fix applied (use proxy in dev)

The app **uses the backend proxy** when `VITE_RESPOND_PROXY_URL` is set. That avoids browser→gateway 401.

**Dev workflow:**

1. In `.env`: `VITE_RESPOND_PROXY_URL=http://localhost:3001` (already set).
2. Start the proxy in a **second terminal**: `npm run proxy`.
3. Start the app: `npm run dev`. Submit quote → request goes Browser → Proxy → Supabase (no 401).

To use direct Supabase (e.g. for testing): remove or comment out `VITE_RESPOND_PROXY_URL` in `.env` and restart Vite.

**Production:** Deploy the proxy as a serverless endpoint (e.g. Vercel serverless that forwards with the user token), and set `VITE_RESPOND_PROXY_URL` to that URL. Or debug why the gateway rejects the user JWT from the browser (cancel-out script + Supabase project JWT settings).

---

## Decision tree

```
                    [Submit quote]
                           |
                    +------+------+
                    |             |
            [Browser → Supabase]  [Browser → Proxy → Supabase]
                    |             |
             401?   |             | 200? → Fault: browser→gateway
                    |             |       (CORS / token not sent / cookie)
                    v             v 401? → Fault: gateway or token
             Run cancel-out script (see below)
                    |
        [Script: A=apikey, B=Bearer anon, C=Bearer user JWT, D=Bearer service_role]
                    |
        Which return 200? → Gateway accepts those auth types.
        All 401? → Check Edge Function config (verify_jwt) and project JWT settings.
```

---

## Step 1: Cancel-out script (which auth does the gateway accept?)

From project root, with a **valid pending** `creator_request_items.id`:

```bash
node scripts/cancel-out-respond.mjs <request_item_id>
```

Example:

```bash
node scripts/cancel-out-respond.mjs d4d57f05-c64b-444b-8a07-73897c995827
```

Uses `.env` for `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Optionally set `SUPABASE_SERVICE_ROLE_KEY` for test D, or `TEST_USER_JWT` for test C (otherwise you’ll be prompted to paste the user JWT).

**Interpretation:**

| Result | Meaning |
|--------|--------|
| A=401, B=404 or B=200 | Gateway requires an `Authorization` header (A=401 = "Missing authorization header"). B=404 means request reached the Edge Function (404 is from our handler, e.g. item not found). So **Bearer anon_key is accepted** by the gateway. |
| A=401, B=401, C=200 | Gateway accepts only **user JWT** (rejects anon). Browser must send user JWT. |
| A=401, B=200/404, C=200 | User JWT works from Node. If browser still 401, fault is **browser → gateway** (token not sent or stripped). Use proxy (Step 2). |
| C=401 with valid user JWT | Gateway rejects that user JWT (expired, wrong key, or project JWT validation). Fix: refresh token before call, or check Supabase JWT secret / project settings. |
| All 401 | Gateway rejects all; check project “Enforce JWT” and Edge Function `verify_jwt: false`. |

---

## Step 2: Backend proxy (browser → our server → Supabase)

If the script shows **C=200** (user JWT works from Node) but the browser still gets 401 when calling Supabase directly, the fault is **browser → gateway**. Prove it by sending the same token via our backend.

1. Start the proxy (loads `.env`):

   ```bash
   node server/proxy.js
   ```

   Listens on `http://localhost:3001/api/creator-respond`.

2. Use the app via the proxy:

   In `.env` add:

   ```env
   VITE_USE_RESPOND_PROXY=true
   VITE_RESPOND_PROXY_URL=http://localhost:3001
   ```

   Restart the Vite dev server, then submit a quote again.

**Interpretation:**

| Proxy path | Direct path | Fault |
|------------|------------|--------|
| 200 | 401 | **Browser → Supabase gateway**: CORS, cookie, or token not attached when calling from browser. Fix: keep using proxy in dev, or fix CORS/token attachment. |
| 401 | 401 | Gateway or token issue (script result should show which auth works). |
| 200 | 200 | No 401; no need for proxy. |

---

## Step 3: Solution options (after you know the fault)

1. **Gateway requires user JWT and browser doesn’t send it**  
   - Use proxy in production (your backend calls Edge Function with the user’s token), or  
   - Ensure the frontend always sends `Authorization: Bearer <user_jwt>` (e.g. after refresh) and that the request isn’t stripped (no CORS/cookie issues).

2. **Gateway rejects valid user JWT from browser only**  
   - Use proxy: frontend → your API → Edge Function with the same JWT.  
   - Or check Supabase project settings and Edge Function `verify_jwt` / JWT verification.

3. **Gateway accepts only anon (B=200) but we send user JWT**  
   - Unlikely; if B=200 and C=401, re-check JWT format/source.  
   - If project has “Enforce JWT”, ensure the function has `verify_jwt: false` if you want to allow anon.

4. **All 401 from script**  
   - Confirm Edge Function export has `verify_jwt: false`.  
   - In Supabase Dashboard → Project → Edge Functions, check whether JWT is enforced at project level and align with the function config.

---

## Quick reference

| Task | Command |
|------|--------|
| Run cancel-out (which auth works) | `node scripts/cancel-out-respond.mjs <item_id>` |
| Start proxy | `node server/proxy.js` |
| Use app via proxy | Set `VITE_USE_RESPOND_PROXY=true` and `VITE_RESPOND_PROXY_URL=http://localhost:3001`, restart Vite |
