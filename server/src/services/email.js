import nodemailer from 'nodemailer';
import { logActivity } from './activity.js';

let transport = null;

export const emailReady = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  const port = Number(process.env.SMTP_PORT || 465);
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });
  return transport;
}

// Lets the tests look at messages without sending them.
export const useTransport = (fake) => {
  transport = fake;
};

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function toHtml(lines, link) {
  const paragraphs = lines.map((line) => `<p style="margin:0 0 14px">${escapeHtml(line)}</p>`).join('');
  const button = link
    ? `<p style="margin:22px 0"><a href="${escapeHtml(link.url)}" style="background:#153a8a;color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none;font-weight:bold">${escapeHtml(link.label)}</a></p>`
    : '';
  return `<div style="max-width:520px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#16203a">
<div style="background:#f7b718;padding:16px 20px;font-size:22px;font-weight:bold">Bandi</div>
<div style="padding:22px 20px">${paragraphs}${button}</div></div>`;
}

// Sends one message and records the result. A mail problem never fails the request:
// the booking is already saved, and the admin can see in the logs what was not sent.
export async function sendEmail(user, { subject, lines, link }) {
  if (!user?.email || user.sample) return;
  if (!emailReady()) {
    await logActivity('email skipped', user, `${subject} (email is not set up)`);
    return;
  }
  try {
    await getTransport().sendMail({
      from: `Bandi <${process.env.SMTP_USER}>`,
      to: user.email,
      subject,
      text: [...lines, link && `${link.label}: ${link.url}`].filter(Boolean).join('\n\n'),
      html: toHtml(lines, link),
    });
    await logActivity('email sent', user, subject);
  } catch (error) {
    console.error('Email failed:', error.message);
    await logActivity('email failed', user, `${subject} (${error.code ?? 'unknown error'})`);
  }
}
