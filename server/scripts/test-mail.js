import 'dotenv/config';
import nodemailer from 'nodemailer';

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

console.log('Host:', SMTP_HOST, 'Port:', SMTP_PORT);
console.log('User:', SMTP_USER);
console.log('Password length:', SMTP_PASS ? SMTP_PASS.length : 'missing'); // should be 16

const port = Number(SMTP_PORT) || 587;
const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
});

try {
  await transporter.verify();
  console.log('Login OK. Emails can be sent.');
} catch (err) {
  console.error('Login failed:', err.message);
}