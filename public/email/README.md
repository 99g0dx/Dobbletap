# Email logo

Auth email templates (Supabase) use a **hosted logo URL** so the image loads in email clients instead of broken base64 images.

- **URL used in templates:** `https://dobbletap.com/email/logo.png`
- **Add your logo:** Place a PNG here named `logo.png` (e.g. 72×72 or 120×40 px). Vite serves `public/` at the site root, so when deployed this file is available at `/email/logo.png` and full URL `https://YOUR_DOMAIN/email/logo.png`.
- If your production domain is different, update the logo URL in:
  - `supabase/email-templates/01-confirm-signup.html`
  - `supabase/email-templates/02-reset-password.html`
  - `supabase/email-templates/03-email-reverification.html`
