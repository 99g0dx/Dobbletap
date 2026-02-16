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

// Design system (Auth / DTTracker templates)
const textPrimary = "#1D1D1F";
const textBody = "#424245";
const textSubtle = "#86868B";
const borderMain = "#E8E8ED";
const borderLight = "#F2F2F7";
const bgLight = "#F5F5F7";
const footerMuted = "#AEAEB2";
const labelMuted = "#AEAEB2";
const linkBlue = "#0066CC";
const btnPrimaryBg = "#1D1D1F";

// DTTracker logo images (base64-encoded PNGs for email-safe inline embedding)
const dttrackerLogoBase64 = "data:image/png;base64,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";
const dttrackerFooterLogoBase64 = "data:image/png;base64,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";

type BrandType = "dttracker" | "dobbletap";

/**
 * Shared email shell: outer table (background + centered card), optional header, content, footer.
 * DTTracker uses light design system; Dobble Tap uses gradient header.
 */
function emailShell(
  brand: BrandType,
  content: string,
  options: { footerLinks?: string } = {}
): string {
  const footerLinks =
    options.footerLinks ||
    `<a href="#" style="color:${footerMuted};text-decoration:none;">Privacy</a> &nbsp;&middot;&nbsp; <a href="#" style="color:${footerMuted};text-decoration:none;">Terms</a> &nbsp;&middot;&nbsp; <a href="#" style="color:${footerMuted};text-decoration:none;">Support</a>`;

  const dttrackerHeader = `
    <tr><td style="padding:40px 48px 0;text-align:center;">
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto;">
        <tr>
          <td style="vertical-align:middle;padding-right:10px;">
            <img src="${dttrackerLogoBase64}" alt="DTTracker" width="36" height="36" style="display:block;width:36px;height:36px;">
          </td>
          <td style="vertical-align:middle;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;font-weight:600;color:${textPrimary};letter-spacing:0.3px;">DTTracker</td>
        </tr>
      </table>
    </td></tr>`;

  const dobbletapHeader = `
    <tr><td style="background:linear-gradient(135deg, ${dobblePrimary} 0%, ${dobblePrimaryDark} 50%, ${dobbleSecondary} 100%);padding:28px 32px;text-align:center;">
      <div style="width:40px;height:40px;margin:0 auto 8px;background:rgba(255,255,255,0.2);border-radius:10px;"></div>
      <div style="font-family:'DM Sans',sans-serif;font-size:20px;font-weight:700;color:${white};letter-spacing:-0.3px;">Dobble Tap</div>
      <div style="font-size:10px;color:rgba(255,255,255,0.7);letter-spacing:2px;text-transform:uppercase;margin-top:2px;">Creator Platform</div>
    </td></tr>`;

  const header = brand === "dttracker" ? dttrackerHeader : dobbletapHeader;

  const bodyBg = brand === "dttracker" ? bgLight : "#F0EFF4";
  const cardShadow =
    brand === "dttracker"
      ? "0 0 0 1px rgba(0,0,0,0.03), 0 2px 4px rgba(0,0,0,0.02), 0 12px 40px rgba(0,0,0,0.06)"
      : "0 1px 3px rgba(0,0,0,0.04), 0 8px 32px rgba(0,0,0,0.08)";
  const cardRadius = brand === "dttracker" ? "18px" : "12px";
  const bodyPadding = brand === "dttracker" ? "48px 48px 40px" : "36px 32px";
  const footerPadding = brand === "dttracker" ? "0 48px 40px" : "24px 32px";
  const footerDivider = brand === "dttracker" ? `height:1px;background:${borderLight};margin-bottom:24px;` : "";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Email</title>
</head>
<body style="margin:0;padding:0;background-color:${bodyBg};color:${textPrimary};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${bodyBg};">
    <tr><td style="padding:40px 24px;">
      <table role="presentation" align="center" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:${white};border-radius:${cardRadius};overflow:hidden;box-shadow:${cardShadow};">
        ${header}
        <tr><td style="padding:${bodyPadding};background:${white};">
          ${content}
        </td></tr>
        <tr><td style="padding:${footerPadding};text-align:center;background:${white};">
          <div style="${footerDivider}"></div>
          ${brand === "dttracker" ? `<div style="margin-bottom:14px;"><img src="${dttrackerFooterLogoBase64}" alt="" width="22" height="22" style="width:22px;height:22px;opacity:0.3;"></div>` : ""}
          <p style="font-size:11px;color:${footerMuted};line-height:1.9;margin:0;">&copy; 2025 ${brand === "dttracker" ? "DTTracker &middot; Campaign Intelligence" : "Dobble Tap"}<br>${footerLinks}</p>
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
    <h1 style="font-size:26px;font-weight:600;color:${textPrimary};letter-spacing:-0.5px;line-height:1.25;margin:0 0 16px;">Confirm your email address.</h1>
    <p style="font-size:15px;line-height:1.65;color:${textBody};margin:0 0 16px;">You&rsquo;ve created a DTTracker account. To complete setup and access your dashboard, please verify your email address.</p>

    <p style="text-align:center;padding:20px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${btnPrimaryBg};color:${white} !important;text-decoration:none;font-weight:500;font-size:15px;padding:13px 28px;border-radius:980px;">Confirm Email Address</a>
    </p>

    <div style="background:${bgLight};border-radius:10px;padding:16px 20px;margin:24px 0;word-break:break-all;">
      <div style="font-size:11px;color:${textSubtle};font-weight:500;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Or copy this link</div>
      <div style="font-size:11.5px;color:${linkBlue};line-height:1.5;">{{ .ConfirmationURL }}</div>
    </div>

    <div style="background:${bgLight};border-radius:10px;padding:14px 18px;margin:24px 0 0;">
      <p style="font-size:13px;color:${textSubtle};line-height:1.55;margin:0;">This link expires in 24 hours. If you didn&rsquo;t create this account, you can safely ignore this email.</p>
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
    <h1 style="font-size:26px;font-weight:600;color:${textPrimary};letter-spacing:-0.5px;line-height:1.25;margin:0 0 16px;">Reset your password.</h1>
    <p style="font-size:15px;line-height:1.65;color:${textBody};margin:0 0 16px;">We received a request to reset the password for your DTTracker account. Click the button below to choose a new one.</p>

    <p style="text-align:center;padding:20px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${btnPrimaryBg};color:${white} !important;text-decoration:none;font-weight:500;font-size:15px;padding:13px 28px;border-radius:980px;">Reset Password</a>
    </p>

    <div style="background:${bgLight};border-radius:10px;padding:16px 20px;margin:24px 0;word-break:break-all;">
      <div style="font-size:11px;color:${textSubtle};font-weight:500;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Or copy this link</div>
      <div style="font-size:11.5px;color:${linkBlue};line-height:1.5;">{{ .ConfirmationURL }}</div>
    </div>

    <div style="height:1px;background:${borderMain};margin:32px 0;"></div>
    <p style="font-size:13px;color:${textSubtle};line-height:1.6;margin:0;">This link expires in 1 hour. If you didn&rsquo;t request this, no action is needed &mdash; your password will remain unchanged and your account is secure.</p>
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
    <h1 style="font-size:26px;font-weight:600;color:${textPrimary};letter-spacing:-0.5px;line-height:1.25;margin:0 0 16px;">Let&rsquo;s verify your email.</h1>
    <p style="font-size:15px;line-height:1.65;color:${textBody};margin:0 0 16px;">Your email address hasn&rsquo;t been verified yet. Verify now to unlock full access to your DTTracker account.</p>

    <p style="text-align:center;padding:20px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:${btnPrimaryBg};color:${white} !important;text-decoration:none;font-weight:500;font-size:15px;padding:13px 28px;border-radius:980px;">Verify Email Address</a>
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0;">
      <tr>
        <td width="33%" style="text-align:center;padding:20px 12px;background:${bgLight};border-radius:12px;">
          <div style="font-size:18px;margin-bottom:8px;">&#128274;</div>
          <div style="font-size:12px;font-weight:600;color:${textPrimary};margin-bottom:2px;">Secure Access</div>
          <div style="font-size:11px;color:${textSubtle};">Protect your data</div>
        </td>
        <td width="4%"></td>
        <td width="33%" style="text-align:center;padding:20px 12px;background:${bgLight};border-radius:12px;">
          <div style="font-size:18px;margin-bottom:8px;">&#128202;</div>
          <div style="font-size:12px;font-weight:600;color:${textPrimary};margin-bottom:2px;">Full Dashboard</div>
          <div style="font-size:11px;color:${textSubtle};">All features unlocked</div>
        </td>
        <td width="4%"></td>
        <td width="33%" style="text-align:center;padding:20px 12px;background:${bgLight};border-radius:12px;">
          <div style="font-size:18px;margin-bottom:8px;">&#128276;</div>
          <div style="font-size:12px;font-weight:600;color:${textPrimary};margin-bottom:2px;">Notifications</div>
          <div style="font-size:11px;color:${textSubtle};">Real-time alerts</div>
        </td>
      </tr>
    </table>

    <div style="height:1px;background:${borderMain};margin:32px 0;"></div>
    <p style="font-size:13px;color:${textSubtle};line-height:1.6;margin:0;">This link expires in 24 hours. Need help? Reach out at <a href="mailto:support@dttracker.com" style="color:${linkBlue};text-decoration:none;">support@dttracker.com</a></p>
  `;
  return emailShell("dttracker", content);
}
