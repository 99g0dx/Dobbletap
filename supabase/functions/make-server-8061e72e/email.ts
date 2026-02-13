/**
 * Lightweight email utility using Resend.
 * Gracefully no-ops when RESEND_API_KEY is not configured.
 */

const RESEND_API = "https://api.resend.com/emails";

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

/**
 * Pre-built email templates
 */

export function offerEmailHtml(campaignTitle: string, brandName: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>New Campaign Offer</h2>
      <p>You've received a new offer for <strong>${brandName} — ${campaignTitle}</strong>.</p>
      <p>Open the app to review the details and accept or decline.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
      <p style="color: #888; font-size: 12px;">You're receiving this because you're a creator on the platform.</p>
    </div>
  `;
}

export function quoteDecisionEmailHtml(
  decision: "accepted" | "declined",
  quotedAmount: number,
  currency: string = "NGN"
): string {
  const isAccepted = decision === "accepted";
  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Quote ${isAccepted ? "Accepted" : "Declined"}</h2>
      <p>Your quote of <strong>${currency} ${quotedAmount.toLocaleString()}</strong> has been
        <strong style="color: ${isAccepted ? "#10b981" : "#ef4444"}">${decision}</strong>.
      </p>
      ${isAccepted ? "<p>The campaign is now active. Check the app for next steps.</p>" : "<p>You can submit a revised quote or contact the brand for more details.</p>"}
      <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
      <p style="color: #888; font-size: 12px;">You're receiving this because you submitted a quote on the platform.</p>
    </div>
  `;
}
