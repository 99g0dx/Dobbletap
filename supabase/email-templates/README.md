# Supabase Auth Email Templates

These HTML files match the templates in `supabase/functions/make-server-8061e72e/email.ts` for use in **Supabase Dashboard → Authentication → Email Templates**.

## How to implement

1. **Optional — regenerate templates** (if you changed `email.ts` and have Deno installed, from repo root):
   ```bash
   deno run --allow-read --allow-write supabase/functions/make-server-8061e72e/export-auth-templates.ts
   ```
   Otherwise use the pre-generated `.html` files in this folder.

2. **Paste into Supabase**:
   - Open [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Authentication** → **Email Templates**.
   - **Confirm signup**: Open `01-confirm-signup.html`, copy the entire contents, and paste into the **Confirm signup** template’s **Message** (body) field.
   - **Reset password**: Open `02-reset-password.html`, copy the entire contents, and paste into the **Reset password** template’s **Message** (body) field.
   - **Re-verification** uses the same template as Confirm signup; you can use `03-email-reverification.html` if you want a dedicated re-verification message.

3. **Do not remove** `{{ .ConfirmationURL }}` from the pasted HTML — Supabase replaces it with the actual link.

4. **Optional**: Configure **Project Settings → Auth → SMTP** to use Resend (or another provider) so these emails are sent via your domain.
