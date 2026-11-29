import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { env } from "../env";
import { escapeHtml, signOrderTrackingToken } from "../utils/security";

function wrapLuxuryEmail(heading: string, bodyHtml: string): string {
  const safeBrand = escapeHtml(brandConfig.name);
  const safeCity = escapeHtml(brandConfig.contact.city);
  const safeCountry = escapeHtml(brandConfig.contact.country);
  const safeEmail = escapeHtml(brandConfig.contact.email);
  return `
    <div style="background:#F6F5F3;padding:40px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111111;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E3DD;padding:40px 32px;">
        <p style="font-family:Georgia,serif;font-size:20px;letter-spacing:0.24em;text-transform:uppercase;margin:0 0 28px;text-align:center;">
          ${safeBrand}
        </p>
        <h1 style="font-family:Georgia,serif;font-size:26px;font-weight:400;margin:0 0 16px;">${escapeHtml(heading)}</h1>
        ${bodyHtml}
        <hr style="border:none;border-top:1px solid #E6E3DD;margin:32px 0 20px;" />
        <p style="font-size:11px;color:#66625C;margin:0;text-align:center;">
          ${safeBrand} · ${safeCity}, ${safeCountry} · ${safeEmail}
        </p>
      </div>
    </div>
  `;
}

async function sendEmail(params: { to: string; subject: string; html: string }) {
  if (!env.resendApiKey) {
    if (!env.isProd) {
      console.info(
        `[Email:dev-log] To: ${params.to} | Subject: ${params.subject} (Set RESEND_API_KEY in .env to deliver live emails)`
      );
    } else {
      console.warn("[Email] RESEND_API_KEY is not configured; email delivery skipped.");
    }
    return { delivered: false };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!res.ok) {
      console.error("[Email] Resend error:", res.status, await res.text());
      return { delivered: false };
    }
    return { delivered: true };
  } catch (err) {
    console.error("[Email] Send failed:", err);
    return { delivered: false };
  }
}

export async function sendStaffInviteEmail(params: {
  email: string;
  role: string;
  token: string;
}) {
  const joinUrl = `${env.adminAppUrl}?invite=${encodeURIComponent(params.token)}`;
  const safeBrand = escapeHtml(brandConfig.name);
  const safeRole = escapeHtml(params.role);
  const safeToken = escapeHtml(params.token);
  const safeJoinUrl = escapeHtml(joinUrl);

  return sendEmail({
    to: params.email,
    subject: `You're invited to ${brandConfig.name} Admin Studio`,
    html: wrapLuxuryEmail(
      "Welcome to the Studio",
      `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          You have been invited to join <strong>${safeBrand} Admin Studio</strong> as <strong>${safeRole}</strong>.
        </p>
        <p style="font-size:13px;color:#444;">Your invitation code:</p>
        <p style="font-family:monospace;font-size:14px;letter-spacing:0.06em;background:#F6F5F3;padding:12px 16px;border:1px solid #E6E3DD;display:inline-block;word-break:break-all;">
          ${safeToken}
        </p>
        <p style="margin-top:24px;">
          <a href="${safeJoinUrl}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            Accept Invitation
          </a>
        </p>
      `
    ),
  });
}

export async function sendPasswordResetEmail(params: { email: string; token: string }) {
  const safeBrand = escapeHtml(brandConfig.name);
  const safeToken = escapeHtml(params.token);
  return sendEmail({
    to: params.email,
    subject: `Reset your ${brandConfig.name} password`,
    html: wrapLuxuryEmail(
      "Password Reset Code",
      `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          Use the reset code below within 30 minutes to choose a new password for your ${safeBrand} account.
        </p>
        <p style="font-family:monospace;font-size:15px;letter-spacing:0.08em;background:#F6F5F3;padding:14px 20px;border:1px solid #E6E3DD;display:inline-block;word-break:break-all;">
          ${safeToken}
        </p>
        <p style="font-size:12px;color:#66625C;margin-top:20px;">
          If you didn't request this reset, you can safely ignore this message.
        </p>
      `
    ),
  });
}

export async function sendOrderConfirmationEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  totalMinor: number;
  shippingZoneName: string;
  items: Array<{ productTitle: string; colorwayName: string; size: string; quantity: number }>;
}) {
  const trackingToken = signOrderTrackingToken(params.orderNumber, params.email);
  // Put tracking token in URL fragment (#t=...) so browsers never transmit it in HTTP request URLs/server logs
  const trackUrl = `${env.webAppUrl}/order/${encodeURIComponent(params.orderNumber)}#t=${encodeURIComponent(trackingToken)}`;
  const safeTrackUrl = escapeHtml(trackUrl);
  const firstName = escapeHtml(params.customerName.trim().split(/\s+/)[0] || "Client");
  const safeOrderNumber = escapeHtml(params.orderNumber);
  const safeZone = escapeHtml(params.shippingZoneName);
  const safeTotal = escapeHtml(formatMoney(params.totalMinor, brandConfig.commerce.defaultCurrency));

  const itemsHtml = params.items
    .map(
      (i) =>
        `<li style="padding:6px 0;font-size:13px;border-bottom:1px solid #F0EDE7;">${escapeHtml(
          i.productTitle
        )} — ${escapeHtml(i.colorwayName)}, Size ${escapeHtml(i.size)} × ${Number(i.quantity)}</li>`
    )
    .join("");

  return sendEmail({
    to: params.email,
    subject: `Order Confirmed · ${params.orderNumber} — ${brandConfig.name}`,
    html: wrapLuxuryEmail(
      `Thank you, ${firstName}`,
      `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          We have received your order <strong>${safeOrderNumber}</strong> (${safeTotal}) via ${safeZone}.
        </p>
        <ul style="list-style:none;padding:0;margin:20px 0;">${itemsHtml}</ul>
        <p style="margin-top:24px;">
          <a href="${safeTrackUrl}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            Track Your Order
          </a>
        </p>
      `
    ),
  });
}

export async function sendOrderStatusEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  status: string;
  trackingNote?: string | null;
}) {
  const trackingToken = signOrderTrackingToken(params.orderNumber, params.email);
  // Put tracking token in URL fragment (#t=...) so browsers never transmit it in HTTP request URLs/server logs
  const trackUrl = `${env.webAppUrl}/order/${encodeURIComponent(params.orderNumber)}#t=${encodeURIComponent(trackingToken)}`;
  const safeTrackUrl = escapeHtml(trackUrl);
  const firstName = escapeHtml(params.customerName.trim().split(/\s+/)[0] || "Client");
  const safeOrderNumber = escapeHtml(params.orderNumber);
  const safeLabel = escapeHtml(params.status.replace(/_/g, " ").toLowerCase());
  const safeNote = params.trackingNote ? escapeHtml(params.trackingNote) : "";

  return sendEmail({
    to: params.email,
    subject: `Order ${params.orderNumber} is now ${params.status.replace(/_/g, " ").toLowerCase()} — ${brandConfig.name}`,
    html: wrapLuxuryEmail(
      `Order Update · ${safeOrderNumber}`,
      `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          Hello ${firstName}, your order status has been updated to
          <strong style="text-transform:uppercase;">${safeLabel}</strong>.
        </p>
        ${
          safeNote
            ? `<p style="font-size:13px;background:#F6F5F3;padding:12px 16px;border:1px solid #E6E3DD;">Note: ${safeNote}</p>`
            : ""
        }
        <p style="margin-top:24px;">
          <a href="${safeTrackUrl}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            View Live Tracking
          </a>
        </p>
      `
    ),
  });
}

export async function sendOrderPaymentReviewEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  totalMinor: number;
}) {
  const trackingToken = signOrderTrackingToken(params.orderNumber, params.email);
  const trackUrl = `${env.webAppUrl}/order/${encodeURIComponent(params.orderNumber)}#t=${encodeURIComponent(trackingToken)}`;
  const safeTrackUrl = escapeHtml(trackUrl);
  const firstName = escapeHtml(params.customerName.trim().split(/\s+/)[0] || "Client");
  const safeOrderNumber = escapeHtml(params.orderNumber);
  const safeTotal = escapeHtml(formatMoney(params.totalMinor, brandConfig.commerce.defaultCurrency));

  return sendEmail({
    to: params.email,
    subject: `Payment Received · Order ${params.orderNumber} Under Review — ${brandConfig.name}`,
    html: wrapLuxuryEmail(
      `Payment received, ${firstName}`,
      `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          We have received your payment (${safeTotal}) for order <strong>${safeOrderNumber}</strong>.
          Our concierge team is reviewing item availability and order status and will confirm dispatch
          or arrange a prompt refund if needed.
        </p>
        <p style="margin-top:24px;">
          <a href="${safeTrackUrl}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            View Order Status
          </a>
        </p>
      `
    ),
  });
}

export async function sendLatePaymentOwnerAlertEmail(params: {
  recipients: string[];
  orderNumber: string;
  customerEmail: string;
  totalMinor: number;
  stockShortage: boolean;
  reason: "timeout" | "manual_cancel";
}) {
  const safeOrderNumber = escapeHtml(params.orderNumber);
  const safeCustomer = escapeHtml(params.customerEmail);
  const safeTotal = escapeHtml(formatMoney(params.totalMinor, brandConfig.commerce.defaultCurrency));
  const safeAdminUrl = escapeHtml(`${env.adminAppUrl}/orders`);
  const reasonText =
    params.reason === "manual_cancel"
      ? "after it had been manually cancelled while unpaid"
      : "after it had been auto-expired for timeout";

  const uniqueRecipients = Array.from(
    new Set(params.recipients.map((r) => r.trim().toLowerCase()).filter(Boolean))
  );
  const targets = uniqueRecipients.length > 0 ? uniqueRecipients : [brandConfig.contact.email];

  return Promise.all(
    targets.map((to) =>
      sendEmail({
        to,
        subject: `[ACTION REQUIRED] Late Payment Received · ${params.orderNumber}`,
        html: wrapLuxuryEmail(
          `Late Payment Alert · ${safeOrderNumber}`,
          `
        <p style="font-size:14px;line-height:1.6;color:#444;">
          Payment (${safeTotal}) was confirmed for order <strong>${safeOrderNumber}</strong> (${safeCustomer})
          ${reasonText}. The order has been restored to <strong>PAID</strong>.
        </p>
        <p style="font-size:13px;background:#FEF2F2;border:1px solid #FCA5A5;padding:12px 16px;color:#7F1D1D;">
          ${
            params.stockShortage
              ? "Stock shortage detected on one or more items — please review inventory or issue a refund promptly."
              : "Stock was deducted successfully. Please verify fulfilment or issue a refund in Admin Studio."
          }
        </p>
        <p style="margin-top:24px;">
          <a href="${safeAdminUrl}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            Review Order in Admin Studio
          </a>
        </p>
      `
        ),
      })
    )
  );
}
