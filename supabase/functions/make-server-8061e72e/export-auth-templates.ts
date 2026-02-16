/**
 * Export Supabase Auth email template HTML to files for copy-paste into Dashboard.
 *
 * Run from repo root or from this directory:
 *   deno run --allow-read --allow-write supabase/functions/make-server-8061e72e/export-auth-templates.ts
 * or from this directory:
 *   deno run --allow-read --allow-write export-auth-templates.ts
 */

import { join } from "https://deno.land/std@0.208.0/path/mod.ts";
import {
  signupConfirmationHtml,
  passwordResetHtml,
  emailReverificationHtml,
} from "./email.ts";

const __dirname = new URL(".", import.meta.url).pathname;
const supabaseDir = join(__dirname, "..", "..");
const outDir = join(supabaseDir, "email-templates");

await Deno.mkdir(outDir, { recursive: true });

await Deno.writeTextFile(
  join(outDir, "01-confirm-signup.html"),
  signupConfirmationHtml()
);
await Deno.writeTextFile(
  join(outDir, "02-reset-password.html"),
  passwordResetHtml()
);
await Deno.writeTextFile(
  join(outDir, "03-email-reverification.html"),
  emailReverificationHtml()
);

console.log("Exported Auth email templates to supabase/email-templates/:");
console.log("  01-confirm-signup.html   → Paste into Authentication → Email Templates → Confirm signup");
console.log("  02-reset-password.html   → Paste into Authentication → Email Templates → Reset password");
console.log("  03-email-reverification.html → Same as Confirm signup (use for re-verification)");
console.log("\nIn each Supabase template, replace the Message body with the full file contents. Keep {{ .ConfirmationURL }} as-is.");
