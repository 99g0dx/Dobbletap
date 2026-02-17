// Single source of truth for Dobbletap transactional emails (Edge Functions).
// Use LOGO_URL only; avoid relative paths or data URIs (many email clients block them).

export const LOGO_URL = 'https://dobbletap.com/email/logo.png';
const BRAND_COLOR = '#1D1D1F';
const BG_COLOR = '#0A0A0A';
const CARD_COLOR = '#111111';
const INFO_BOX_COLOR = '#1A1A1A';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_SECONDARY = '#94A3B8';
const TEXT_MUTED = '#64748B';
const BORDER_COLOR = 'rgba(255,255,255,0.08)';
const SITE_URL = 'https://dobbletap.com';
const PRODUCT_NAME = 'Dobbletap';

export const emailStyles = {
  BRAND_COLOR,
  BG_COLOR,
  CARD_COLOR,
  INFO_BOX_COLOR,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  BORDER_COLOR,
};

export function emailHeader(): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="margin: 0; padding: 0; background-color: ${BG_COLOR}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <div style="max-width: 600px; margin: 0 auto; background-color: ${BG_COLOR};">
      <div style="padding: 32px 30px 24px; text-align: center; border-bottom: 1px solid ${BORDER_COLOR};">
        <a href="${SITE_URL}" style="text-decoration: none; display: inline-block;">
          <img src="${LOGO_URL}" alt="${PRODUCT_NAME}" width="140" height="40" border="0" style="display: block; margin: 0 auto; max-width: 140px; height: auto;" />
        </a>
      </div>
      <div style="padding: 40px 30px;">`;
}

export function emailFooter(): string {
  return `      </div>
      <div style="padding: 24px 30px; text-align: center; border-top: 1px solid ${BORDER_COLOR};">
        <p style="margin: 0 0 4px 0; font-size: 12px; color: ${TEXT_MUTED};">&copy; ${new Date().getFullYear()} ${PRODUCT_NAME}</p>
        <a href="${SITE_URL}" style="font-size: 12px; color: ${TEXT_MUTED}; text-decoration: none;">${SITE_URL.replace(/^https?:\/\//, '')}</a>
      </div>
    </div>
  </body>
</html>`;
}

export function emailButton(text: string, url: string): string {
  return `<div style="text-align: center; margin: 32px 0;">
  <a href="${url}" style="display: inline-block; background-color: ${BRAND_COLOR}; color: #FFFFFF; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;">${text}</a>
</div>`;
}

export function emailHeading(text: string): string {
  return `<h1 style="color: ${TEXT_PRIMARY}; margin: 0 0 8px 0; font-size: 24px; font-weight: 700; text-align: center;">${text}</h1>`;
}

export function emailSubtext(text: string): string {
  return `<p style="color: ${TEXT_SECONDARY}; margin: 0; font-size: 15px; line-height: 1.6; text-align: center;">${text}</p>`;
}

export function emailLinkText(text: string, url: string): string {
  return `<p style="color: ${TEXT_MUTED}; font-size: 13px; margin-top: 16px; text-align: center; word-break: break-all;">
  ${text}: <a href="${url}" style="color: ${BRAND_COLOR}; text-decoration: none;">${url}</a>
</p>`;
}
