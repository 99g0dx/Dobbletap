/**
 * Lightweight email utility using Resend.
 * Gracefully no-ops when RESEND_API_KEY is not configured.
 *
 * All HTML is email-client safe: inline styles, table-based layout, no CSS variables.
 */

const RESEND_API = "https://api.resend.com/emails";

/** Base URL for app links in Resend emails (campaign/quote CTAs). */
function getFrontendUrl(): string {
  return Deno.env.get("FRONTEND_URL") || "https://dobbletap.com";
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  from,
}: SendEmailOptions): Promise<{ ok: boolean; error?: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY not set — skipping email to", to);
    return { ok: false, error: "RESEND_API_KEY not configured" };
  }

  const senderAddress =
    from || Deno.env.get("EMAIL_FROM") || "noreply@yourdomain.com";

  try {
    const res = await fetch(RESEND_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: senderAddress,
        to,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("[email] Resend API error:", res.status, body);
      return { ok: false, error: `Resend ${res.status}: ${body}` };
    }

    console.log("[email] Sent to", to, "—", subject);
    return { ok: true };
  } catch (err) {
    console.error("[email] Failed to send:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// ─── Shared colors (inline-safe) ───────────────────────────────────────────
const gray50 = "#FAFAFA";
const gray100 = "#F4F4F5";
const gray200 = "#E4E4E7";
const gray400 = "#A1A1AA";
const gray500 = "#71717A";
const gray600 = "#52525B";
const gray700 = "#3F3F46";
const gray800 = "#27272A";
const gray900 = "#18181B";
const white = "#FFFFFF";
const accent = "#6C5CE7";
const accentLight = "#A29BFE";
const accentDark = "#4834D4";
const success = "#00B894";
const successLight = "#E8FBF5";
const danger = "#E17055";
const dangerLight = "#FDECEA";
const dobblePrimary = "#FF6B6B";
const dobblePrimaryDark = "#EE5A24";
const dobbleSecondary = "#FFC312";

type BrandType = "dttracker" | "dobbletap";

/**
 * Shared email shell: outer table (background + centered card), optional header, content, footer.
 * Header is either DTTracker (dark) or Dobble Tap (gradient).
 */
function emailShell(
  brand: BrandType,
  content: string,
  options: { footerLinks?: string } = {}
): string {
  const footerLinks =
    options.footerLinks ||
    '<a href="#" style="color:#71717A;text-decoration:underline;">Privacy Policy</a> · <a href="#" style="color:#71717A;text-decoration:underline;">Terms</a> · <a href="#" style="color:#71717A;text-decoration:underline;">Email Preferences</a>';

  const dttrackerHeader = `
    <tr><td style="background-color:${gray900};padding:28px 32px;text-align:center;">
      <div style="font-family:'Space Mono',monospace,sans-serif;font-size:18px;font-weight:700;color:${white};letter-spacing:2px;">DT<span style="color:${accentLight};">TRACKER</span></div>
      <div style="font-size:10px;color:${gray400};letter-spacing:3px;text-transform:uppercase;margin-top:4px;">Campaign Intelligence</div>
    </td></tr>`;

  const dobbletapHeader = `
    <tr><td style="background:linear-gradient(135deg, ${dobblePrimary} 0%, ${dobblePrimaryDark} 50%, ${dobbleSecondary} 100%);padding:28px 32px;text-align:center;">
      <div style="width:40px;height:40px;margin:0 auto 8px;background:rgba(255,255,255,0.2);border-radius:10px;"></div>
      <div style="font-family:'DM Sans',sans-serif;font-size:20px;font-weight:700;color:${white};letter-spacing:-0.3px;">Dobble Tap</div>
      <div style="font-size:10px;color:rgba(255,255,255,0.7);letter-spacing:2px;text-transform:uppercase;margin-top:2px;">Creator Platform</div>
    </td></tr>`;

  const header = brand === "dttracker" ? dttrackerHeader : dobbletapHeader;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Email</title>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background-color:#F0EFF4;font-family:'DM Sans',sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F0EFF4;">
    <tr><td style="padding:40px 20px;">
      <table role="presentation" align="center" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:${white};border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.04), 0 8px 32px rgba(0,0,0,0.08);">
        ${header}
        <tr><td style="padding:36px 32px;background:${white};">
          ${content}
        </td></tr>
        <tr><td style="padding:24px 32px;border-top:1px solid ${gray100};text-align:center;background:${white};">
          <p style="font-size:11px;color:${gray400};line-height:1.8;margin:0;">&copy; 2025 ${brand === "dttracker" ? "DTTracker" : "Dobble Tap"}. All rights reserved.<br>${footerLinks}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Resend templates (Campaign Offer, Quote Decision) ─────────────────────

export function offerEmailHtml(campaignTitle: string, brandName: string): string {
  const brandInitial = (brandName || "B").charAt(0).toUpperCase();
  const dashboardUrl = getFrontendUrl();
  const offerUrl = `${dashboardUrl}/app/campaigns`;

  const content = `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">You've got a new campaign offer!</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">A brand wants to work with you. Review the campaign details below and head to your dashboard to accept or negotiate.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${gray50};border:1px solid ${gray200};border-radius:10px;margin:20px 0;">
      <tr><td style="padding:20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding-bottom:14px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,${accent},${accentLight});color:${white};font-weight:700;font-size:16px;text-align:center;vertical-align:middle;">${brandInitial}</td>
                  <td style="padding-left:12px;vertical-align:middle;">
                    <div style="font-weight:600;font-size:14px;color:${gray900};">${escapeHtml(brandName)}</div>
                    <div style="font-size:11px;color:${gray400};text-transform:uppercase;letter-spacing:0.5px;">Brand Campaign</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr><td style="font-weight:700;font-size:16px;color:${gray900};margin-bottom:12px;line-height:1.4;">${escapeHtml(campaignTitle)}</td></tr>
          <tr><td>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:10px 0;">
              <tr>
                <td width="50%" style="background:${white};border:1px solid ${gray200};border-radius:8px;padding:12px;">
                  <div style="font-size:10px;color:${gray400};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Platform</div>
                  <div style="font-size:15px;font-weight:600;color:${gray900};">See offer</div>
                </td>
                <td width="50%" style="background:${white};border:1px solid ${gray200};border-radius:8px;padding:12px;">
                  <div style="font-size:10px;color:${gray400};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Task Type</div>
                  <div style="font-size:15px;font-weight:600;color:${gray900};">Campaign</div>
                </td>
              </tr>
              <tr>
                <td width="50%" style="background:${white};border:1px solid ${gray200};border-radius:8px;padding:12px;">
                  <div style="font-size:10px;color:${gray400};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Deadline</div>
                  <div style="font-size:15px;font-weight:600;color:${gray900};">In app</div>
                </td>
                <td width="50%" style="background:${white};border:1px solid ${gray200};border-radius:8px;padding:12px;">
                  <div style="font-size:10px;color:${gray400};text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Payout</div>
                  <div style="font-size:15px;font-weight:600;color:${success};">In app</div>
                </td>
              </tr>
            </table>
          </td></tr>
        </table>
      </td></tr>
    </table>

    <p style="text-align:center;margin:24px 0 8px;">
      <a href="${offerUrl}" style="display:inline-block;background:linear-gradient(135deg,${dobblePrimary},${dobblePrimaryDark});color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">View Full Offer &rarr;</a>
    </p>
    <p style="text-align:center;">
      <a href="${dashboardUrl}" style="display:inline-block;color:${accent} !important;text-decoration:none;font-weight:600;font-size:13px;padding:10px 24px;">Open Dashboard</a>
    </p>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin-top:24px;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;">Campaign offers are time-sensitive. Log in to your Dobble Tap dashboard to review the full brief, deliverables, and terms.</p>
    </div>
  `;

  return emailShell("dobbletap", content, {
    footerLinks: `<a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Privacy Policy</a> · <a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Terms</a> · <a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Email Preferences</a>`,
  });
}

export function quoteDecisionEmailHtml(
  decision: "accepted" | "declined",
  quotedAmount: number,
  currency: string = "NGN"
): string {
  const isAccepted = decision === "accepted";
  const dashboardUrl = getFrontendUrl();
  const campaignsUrl = `${dashboardUrl}/app/campaigns`;
  const amountFormatted = quotedAmount.toLocaleString();
  const amountColor = isAccepted ? success : danger;
  const statusText = isAccepted ? "ACCEPTED" : "DECLINED";
  const statusBg = isAccepted ? successLight : dangerLight;
  const statusColor = isAccepted ? "#00A884" : danger;

  const content = isAccepted
    ? `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">Great news — your quote was accepted!</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">The brand has approved your quoted amount. You can now proceed with the campaign deliverables.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${gray50};border:1px solid ${gray200};border-radius:10px;margin:20px 0;">
      <tr><td style="padding:24px;text-align:center;">
        <div style="font-size:14px;color:${gray400};font-weight:500;">${currency}</div>
        <div style="font-family:'Space Mono',monospace,sans-serif;font-size:36px;font-weight:700;color:${amountColor};letter-spacing:-1px;margin:4px 0;">&#8358;${amountFormatted}</div>
        <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:4px;color:${success};">&#10003; ${statusText}</div>
      </td></tr>
    </table>

    <p style="text-align:center;margin:8px 0;">
      <span style="display:inline-block;padding:6px 14px;border-radius:20px;font-size:12px;font-weight:600;background:${statusBg};color:${statusColor};"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;vertical-align:middle;margin-right:6px;"></span>Quote Accepted</span>
    </p>

    <div style="height:1px;background:${gray200};margin:24px 0;"></div>

    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">Head to your dashboard to review the campaign brief and start creating. The payout will be credited to your wallet once deliverables are approved.</p>

    <p style="text-align:center;margin:24px 0 8px;">
      <a href="${campaignsUrl}" style="display:inline-block;background:${success};color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">Start Campaign &rarr;</a>
    </p>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin-top:24px;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;"><strong>Tip:</strong> Complete deliverables before the deadline to maintain your creator rating and unlock higher-tier campaigns.</p>
    </div>
  `
    : `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">Your quote wasn't accepted this time</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">Unfortunately, the brand has decided not to proceed with your quoted amount for this campaign.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${gray50};border:1px solid ${gray200};border-radius:10px;margin:20px 0;">
      <tr><td style="padding:24px;text-align:center;">
        <div style="font-size:14px;color:${gray400};font-weight:500;">${currency}</div>
        <div style="font-family:'Space Mono',monospace,sans-serif;font-size:36px;font-weight:700;color:${amountColor};letter-spacing:-1px;margin:4px 0;text-decoration:line-through;">&#8358;${amountFormatted}</div>
        <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:4px;color:${danger};">&#10007; ${statusText}</div>
      </td></tr>
    </table>

    <p style="text-align:center;margin:8px 0;">
      <span style="display:inline-block;padding:6px 14px;border-radius:20px;font-size:12px;font-weight:600;background:${statusBg};color:${statusColor};"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;vertical-align:middle;margin-right:6px;"></span>Quote Declined</span>
    </p>

    <div style="height:1px;background:${gray200};margin:24px 0;"></div>

    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">Don't be discouraged — new campaign opportunities are posted regularly. Keep your profile updated and your portfolio strong to attract more brands.</p>

    <p style="text-align:center;margin:24px 0 8px;">
      <a href="${campaignsUrl}" style="display:inline-block;background:linear-gradient(135deg,${dobblePrimary},${dobblePrimaryDark});color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">Browse New Campaigns</a>
    </p>
    <p style="text-align:center;">
      <a href="${dashboardUrl}" style="display:inline-block;color:${accent} !important;text-decoration:none;font-weight:600;font-size:13px;padding:10px 24px;">Update My Profile</a>
    </p>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin-top:24px;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;"><strong>Tip:</strong> Creators with complete profiles and strong engagement rates receive 3x more campaign offers.</p>
    </div>
  `;

  return emailShell("dobbletap", content, {
    footerLinks: `<a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Privacy Policy</a> · <a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Terms</a> · <a href="${dashboardUrl}" style="color:${gray500};text-decoration:underline;">Email Preferences</a>`,
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── Supabase Auth templates (copy-paste into Dashboard) ────────────────────
//
// Paste the **return value** of each function into:
//   Supabase Dashboard → Authentication → Email Templates
//
// Use {{ .ConfirmationURL }} in the template; Supabase replaces it with the confirm/reset link.

/**
 * 01 — Signup Confirmation
 * Dashboard: Authentication → Email Templates → Confirm signup
 */
export function signupConfirmationHtml(): string {
  const content = `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">Confirm your email address</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">Welcome! You're one step away from activating your account. Click the button below to verify your email.</p>

    <p style="text-align:center;margin:28px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${accent};color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">Confirm Email Address</a>
    </p>

    <div style="height:1px;background:${gray200};margin:24px 0;"></div>

    <p style="font-size:12px;color:${gray400};margin:0 0 4px;">If the button doesn't work, copy and paste this link into your browser:</p>
    <p style="font-size:11px;color:${accent};word-break:break-all;margin-top:4px;font-family:'Space Mono',monospace,sans-serif;">{{ .ConfirmationURL }}</p>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin:20px 0;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;">This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
    </div>
  `;
  return emailShell("dttracker", content);
}

/**
 * 02 — Password Reset
 * Dashboard: Authentication → Email Templates → Reset password
 */
export function passwordResetHtml(): string {
  const content = `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">Reset your password</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">We received a request to reset the password for your account. Click the button below to choose a new password.</p>

    <p style="text-align:center;margin:28px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${accent};color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">Reset Password</a>
    </p>

    <div style="height:1px;background:${gray200};margin:24px 0;"></div>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin:20px 0;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;">This link expires in 1 hour for security. If you didn't request a password reset, please ignore this email — your account remains secure.</p>
    </div>

    <p style="font-size:12px;color:${gray400};margin:16px 0 0;">If the button doesn't work, copy and paste this link:</p>
    <p style="font-size:11px;color:${accent};word-break:break-all;margin-top:4px;font-family:'Space Mono',monospace,sans-serif;">{{ .ConfirmationURL }}</p>
  `;
  return emailShell("dttracker", content);
}

/**
 * 03 — Email Re-verification
 * Uses the same Supabase template as Confirm signup (resend sends the same template).
 * Dashboard: Authentication → Email Templates → Confirm signup
 */
export function emailReverificationHtml(): string {
  const content = `
    <h2 style="font-size:22px;font-weight:700;color:${gray900};margin:0 0 12px;letter-spacing:-0.3px;line-height:1.3;">Let's verify your email</h2>
    <p style="font-size:14px;line-height:1.7;color:${gray600};margin:0 0 16px;">Your email address hasn't been verified yet. Click the button below to confirm it now and get full access to your dashboard.</p>

    <p style="text-align:center;margin:28px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${accent};color:${white} !important;text-decoration:none;font-weight:600;font-size:14px;padding:14px 32px;border-radius:8px;">Verify My Email</a>
    </p>

    <div style="height:1px;background:${gray200};margin:24px 0;"></div>

    <p style="font-size:13px;color:${gray500};text-align:center;margin:0 0 16px;">Why verify?</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td width="33%" style="background:${gray50};border:1px solid ${gray200};border-radius:8px;padding:14px;text-align:center;">
          <div style="font-size:20px;margin-bottom:4px;">&#128274;</div>
          <div style="font-size:12px;font-weight:600;color:${gray700};">Secure Access</div>
          <div style="font-size:11px;color:${gray400};margin-top:2px;">Protect your account</div>
        </td>
        <td width="8%"></td>
        <td width="33%" style="background:${gray50};border:1px solid ${gray200};border-radius:8px;padding:14px;text-align:center;">
          <div style="font-size:20px;margin-bottom:4px;">&#128202;</div>
          <div style="font-size:12px;font-weight:600;color:${gray700};">Full Dashboard</div>
          <div style="font-size:11px;color:${gray400};margin-top:2px;">Unlock all features</div>
        </td>
        <td width="8%"></td>
        <td width="33%" style="background:${gray50};border:1px solid ${gray200};border-radius:8px;padding:14px;text-align:center;">
          <div style="font-size:20px;margin-bottom:4px;">&#128276;</div>
          <div style="font-size:12px;font-weight:600;color:${gray700};">Notifications</div>
          <div style="font-size:11px;color:${gray400};margin-top:2px;">Get real-time alerts</div>
        </td>
      </tr>
    </table>

    <div style="background:${gray50};border-left:3px solid ${gray200};padding:12px 16px;border-radius:0 6px 6px 0;margin-top:24px;">
      <p style="font-size:12px;color:${gray500};margin:0;line-height:1.6;">This link expires in 24 hours. Need help? Contact support.</p>
    </div>
  `;
  return emailShell("dttracker", content);
}
