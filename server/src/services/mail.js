import nodemailer from 'nodemailer';
import prisma from '../config/prisma.js';

let transporter; // undefined = not created yet, null = email not configured

function getTransporter() {
  if (transporter !== undefined) return transporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.warn('Email is not configured (SMTP_* variables missing). Notifications are skipped.');
    transporter = null;
    return null;
  }

  const port = Number(SMTP_PORT) || 587;
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transporter;
}

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
const oneLine = (value) => String(value).replace(/[\r\n]+/g, ' ');
const pretty = (v) => v.charAt(0) + v.slice(1).toLowerCase().replace('_', ' ');
const ticketUrl = (id) =>
  `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')}/tickets/${id}`;

// Never throws: a failed email must never break ticket creation or assignment
async function send({ to, subject, text, html }) {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
  } catch (err) {
    console.error('Email failed:', err.message);
  }
}

function buildEmail(intro, ticket) {
  const url = ticketUrl(ticket.id);
  const description =
    ticket.description.length > 500 ? `${ticket.description.slice(0, 500)}...` : ticket.description;
  const rows = [
    ['Ticket', `#${ticket.id} ${ticket.title}`],
    ['Category', ticket.category.name],
    ['Priority', pretty(ticket.priority)],
    ['Raised by', ticket.createdBy.name],
  ];

  const text =
    `${intro}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${description}\n\nOpen the ticket: ${url}\n`;

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:560px;color:#17262d">
    <p style="font-size:16px">${esc(intro)}</p>
    <table style="border-collapse:collapse;width:100%">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 12px 6px 0;color:#52656e;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0"><strong>${esc(v)}</strong></td></tr>`
        )
        .join('')}
    </table>
    <p style="white-space:pre-wrap;background:#f3f6f8;padding:12px;border-radius:6px">${esc(description)}</p>
    <p><a href="${esc(url)}" style="display:inline-block;background:#0e7c86;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Open ticket</a></p>
  </div>`;

  return { text, html };
}

// Tells every agent and admin (except the creator) that a ticket was raised
export async function notifyNewTicket(ticket) {
  if (process.env.NODE_ENV === 'test') return;
  try {
    const staff = await prisma.user.findMany({
      where: {
  role: { in: ['AGENT', 'ADMIN'] },
  id: { notIn: [ticket.createdById, ticket.assignedToId].filter(Boolean) },
},
      select: { email: true },
    });
    if (staff.length === 0) return;

    const { text, html } = buildEmail(
      `${ticket.createdBy.name} raised a new ${pretty(ticket.priority).toLowerCase()} priority ticket.`,
      ticket
    );
    const subject = oneLine(`New ${pretty(ticket.priority).toLowerCase()} ticket #${ticket.id}: ${ticket.title}`);

    await Promise.allSettled(staff.map((s) => send({ to: s.email, subject, text, html })));
  } catch (err) {
    console.error('New-ticket notification failed:', err.message);
  }
}

// Tells the new assignee that a ticket is theirs
export async function notifyTicketAssigned(ticket) {
  if (process.env.NODE_ENV === 'test') return;
  try {
    if (!ticket.assignedTo?.email) return;

    const { text, html } = buildEmail(
      `Hi ${ticket.assignedTo.name}, ticket #${ticket.id} has been assigned to you.`,
      ticket
    );
    await send({
      to: ticket.assignedTo.email,
      subject: oneLine(`Ticket #${ticket.id} assigned to you: ${ticket.title}`),
      text,
      html,
    });
  } catch (err) {
    console.error('Assignment notification failed:', err.message);
  }
}