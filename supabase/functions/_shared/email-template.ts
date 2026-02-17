// Single source of truth for Dobbletap transactional emails (Edge Functions).
// Use LOGO_URL only; avoid relative paths or data URIs (many email clients block them).
// Mobile-first: base styles for small screens; @media (min-width) for desktop.
// Theme: default light (high contrast); @media (prefers-color-scheme: dark) for dark.

export const LOGO_URL = 'https://dobbletap.com/email/logo.png';
const BRAND_COLOR = '#1D1D1F';
const SITE_URL = 'https://dobbletap.com';
const PRODUCT_NAME = 'Dobbletap';

// Light theme (default) – high contrast, WCAG-friendly
const LIGHT_BG = '#F5F5F7';
const LIGHT_CARD = '#FFFFFF';
const LIGHT_SURFACE = '#F0F0F0';
const LIGHT_TEXT = '#1D1D1F';
const LIGHT_TEXT_SECONDARY = '#424245';
const LIGHT_TEXT_MUTED = '#71717A';
const LIGHT_BORDER = '#E8E8ED';
const LIGHT_BORDER_SUBTLE = '#EEEEEF';

// Dark theme – used in prefers-color-scheme: dark
const DARK_BG = '#0A0A0A';
const DARK_CARD = '#111111';
const DARK_SURFACE = '#1A1A1A';
const DARK_TEXT = '#FAFAFA';
const DARK_TEXT_SECONDARY = '#A1A1AA';
const DARK_TEXT_MUTED = '#71717A';
const DARK_BORDER = 'rgba(255,255,255,0.08)';
const DARK_BORDER_SUBTLE = 'rgba(255,255,255,0.04)';

// Mobile-first spacing (px)
const SPACE_12 = '12px';
const SPACE_16 = '16px';
const SPACE_20 = '20px';
const SPACE_24 = '24px';
const SPACE_32 = '32px';
const SPACE_40 = '40px';

// Logo: smaller, mobile-first (scales up on desktop via media query)
const LOGO_WIDTH_MOBILE = 88;
const LOGO_HEIGHT_MOBILE = 25;

export const emailStyles = {
  BRAND_COLOR,
  LIGHT_BG,
  LIGHT_CARD,
  LIGHT_SURFACE,
  LIGHT_TEXT,
  LIGHT_TEXT_SECONDARY,
  LIGHT_TEXT_MUTED,
  DARK_BG,
  DARK_CARD,
  DARK_SURFACE,
  DARK_TEXT,
  DARK_TEXT_SECONDARY,
  DARK_TEXT_MUTED,
};

const STYLES = `
  /* Mobile-first: base = small viewport */
  .email-body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
  .email-card { width: 100% !important; max-width: 560px; }
  .logo-img { display: block; margin: 0 auto; height: auto; border: 0; }
  .email-button { display: inline-block; text-decoration: none; font-weight: 600; letter-spacing: 0.02em; -webkit-text-size-adjust: none; }
  @media (min-width: 600px) {
    .email-outer-pad { padding: 40px 24px !important; }
    .email-logo-cell { padding: 28px 24px 20px !important; }
    .email-logo-img { max-width: 104px !important; }
    .email-content-cell { padding: 40px 40px !important; }
    .email-content-cell-inner { padding: 0 8px !important; }
    .email-footer-cell { padding: 28px 40px !important; }
    .email-heading { font-size: 22px !important; }
    .email-subtext { font-size: 15px !important; }
    .email-copy-box { padding: 16px 24px !important; }
  }
  @media (prefers-color-scheme: dark) {
    .email-body { background-color: ${DARK_BG} !important; }
    .email-outer { background-color: ${DARK_BG} !important; }
    .email-card-inner { background-color: ${DARK_CARD} !important; border-color: ${DARK_BORDER} !important; }
    .email-logo-cell { border-bottom-color: ${DARK_BORDER_SUBTLE} !important; }
    .email-content-cell { background-color: ${DARK_CARD} !important; }
    .email-text-primary { color: ${DARK_TEXT} !important; }
    .email-text-secondary { color: ${DARK_TEXT_SECONDARY} !important; }
    .email-text-muted { color: ${DARK_TEXT_MUTED} !important; }
    .email-surface { background-color: ${DARK_SURFACE} !important; border-color: ${DARK_BORDER_SUBTLE} !important; }
    .email-link { color: ${DARK_TEXT_SECONDARY} !important; }
    .email-footer-cell { border-top-color: ${DARK_BORDER_SUBTLE} !important; background-color: ${DARK_CARD} !important; }
    .email-footer-cell .email-text-muted { color: ${DARK_TEXT_MUTED} !important; }
    .email-footer-cell a { color: ${DARK_TEXT_MUTED} !important; }
  }
`;

export function emailHeader(): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>${PRODUCT_NAME}</title>
    <style type="text/css">${STYLES}</style>
  </head>
  <body class="email-body" style="margin:0;padding:0;background-color:${LIGHT_BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-outer" style="background-color:${LIGHT_BG};">
      <tr>
        <td align="center" class="email-outer-pad" style="padding:24px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-card" style="max-width:560px;margin:0 auto;">
            <tr>
              <td class="email-card-inner" style="background-color:${LIGHT_CARD};border-radius:12px;border:1px solid ${LIGHT_BORDER};overflow:hidden;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td class="email-logo-cell" style="padding:24px 20px 16px;text-align:center;border-bottom:1px solid ${LIGHT_BORDER_SUBTLE};">
                      <a href="${SITE_URL}" style="text-decoration:none;display:inline-block;">
                        <img src="${LOGO_URL}" alt="${PRODUCT_NAME}" width="${LOGO_WIDTH_MOBILE}" height="${LOGO_HEIGHT_MOBILE}" class="logo-img email-logo-img" border="0" style="display:block;margin:0 auto;max-width:${LOGO_WIDTH_MOBILE}px;height:auto;border:0;" />
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td class="email-content-cell" style="padding:32px 20px;background-color:${LIGHT_CARD};">`;
}

export function emailFooter(): string {
  return `
                    </td>
                  </tr>
                  <tr>
                    <td class="email-footer-cell" style="padding:20px 20px;text-align:center;border-top:1px solid ${LIGHT_BORDER_SUBTLE};background-color:${LIGHT_CARD};">
                      <p class="email-text-muted" style="margin:0 0 6px 0;font-size:12px;color:${LIGHT_TEXT_MUTED};line-height:1.5;">&copy; ${new Date().getFullYear()} ${PRODUCT_NAME}</p>
                      <a href="${SITE_URL}" style="font-size:12px;color:${LIGHT_TEXT_MUTED};text-decoration:none;">${SITE_URL.replace(/^https?:\/\//, '')}</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function emailHeading(text: string): string {
  return `<h1 class="email-text-primary email-heading" style="color:${LIGHT_TEXT};margin:0 0 ${SPACE_12};font-size:20px;font-weight:600;line-height:1.3;letter-spacing:-0.02em;text-align:center;">${text}</h1>`;
}

export function emailSubtext(text: string): string {
  return `<p class="email-text-secondary email-subtext" style="color:${LIGHT_TEXT_SECONDARY};margin:0 auto;font-size:14px;line-height:1.6;text-align:center;max-width:360px;padding:0 ${SPACE_16};">${text}</p>`;
}

export function emailButton(text: string, url: string): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:${SPACE_32} 0;">
      <tr>
        <td align="center" style="padding:0 ${SPACE_16};">
          <a href="${url}" class="email-button" style="background-color:${BRAND_COLOR};color:#FFFFFF !important;font-size:15px;padding:14px 28px;border-radius:999px;">${text}</a>
        </td>
      </tr>
    </table>`;
}

export function emailLinkText(label: string, url: string): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:${SPACE_24} 0;">
      <tr>
        <td style="padding:0 ${SPACE_16};">
          <div class="email-surface email-copy-box" style="background-color:${LIGHT_SURFACE};border-radius:10px;padding:12px 16px;border:1px solid ${LIGHT_BORDER_SUBTLE};">
            <p class="email-text-muted" style="margin:0 0 8px 0;font-size:11px;color:${LIGHT_TEXT_MUTED};font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">${label}</p>
            <a href="${url}" class="email-link" style="font-size:13px;color:${LIGHT_TEXT_SECONDARY};text-decoration:none;word-break:break-all;line-height:1.5;">${url}</a>
          </div>
        </td>
      </tr>
    </table>`;
}

export function emailInfoCallout(text: string): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:${SPACE_32} 0 0;">
      <tr>
        <td style="padding:0 ${SPACE_16};">
          <p class="email-text-muted" style="margin:0;font-size:13px;color:${LIGHT_TEXT_MUTED};line-height:1.6;text-align:center;">${text}</p>
        </td>
      </tr>
    </table>`;
}
