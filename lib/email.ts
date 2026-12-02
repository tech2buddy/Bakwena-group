import "server-only";
import { PROGRAMME } from "./config";

/**
 * Sends email through Resend (https://resend.com) when RESEND_API_KEY is set.
 * Without a key (local development) the message is only logged.
 * Email failures never block a submission — the application is already saved.
 */
async function send(to: string, subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? `GEYFSP <noreply@bakwenagroup.co.za>`;
  if (!key) {
    console.info(`[email:dev] to=${to} subject="${subject}"`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, reply_to: replyTo }),
    });
    if (!res.ok) console.error(`[email] failed (${res.status}): ${await res.text()}`);
  } catch (e) {
    console.error("[email] failed", e);
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendApplicantConfirmation(to: string, name: string, reference: string) {
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1d1d1f">
    <h2 style="margin:0 0 12px">Application received</h2>
    <p>Dear ${esc(name)},</p>
    <p>Thank you for applying to the <b>${PROGRAMME.name} (${PROGRAMME.short}) ${PROGRAMME.year}</b>.</p>
    <p>Your reference number is:</p>
    <p style="font-size:20px;font-family:monospace;letter-spacing:1px;background:#f5f5f7;padding:12px 16px;border-radius:10px;display:inline-block">${reference}</p>
    <p>Please quote this reference in any correspondence. The programme team will contact successful applicants after the closing date.</p>
    <p style="color:#6e6e73;font-size:13px">${PROGRAMME.partners[0]} &amp; ${PROGRAMME.partners[1]} · ${PROGRAMME.contactEmail}</p>
  </div>`;
  await send(to, `GEYFSP ${PROGRAMME.year} application received — ${reference}`, html, PROGRAMME.contactEmail);
}

export async function notifyProgrammeTeam(reference: string, name: string, type: string) {
  const to = process.env.NOTIFY_EMAIL ?? PROGRAMME.contactEmail;
  const html = `<p>A new GEYFSP ${PROGRAMME.year} application has been submitted.</p>
    <p><b>Reference:</b> ${reference}<br><b>Applicant:</b> ${esc(name)}<br><b>Type:</b> ${esc(type)}</p>
    <p>Review it in the GEYFSP admin dashboard. Personal documents are not attached to this email for privacy.</p>`;
  await send(to, `New GEYFSP application — ${reference}`, html);
}
