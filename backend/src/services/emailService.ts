import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

let cachedTransporter: Transporter | null = null;
let cachedKey = '';

function isGmailConfigured(): boolean {
  return Boolean(env.gmailUser && env.gmailAppPassword);
}

function isGenericSmtpConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

export function isEmailConfigured(): boolean {
  return isGmailConfigured() || isGenericSmtpConfigured();
}

export function getEmailProviderLabel(): 'gmail-smtp' | 'smtp' | 'unconfigured' {
  if (isGmailConfigured()) return 'gmail-smtp';
  if (isGenericSmtpConfigured()) return 'smtp';
  return 'unconfigured';
}

function getTransporter(): Transporter {
  if (!isEmailConfigured()) {
    throw new AppError(
      'Gmail SMTP is not configured yet. Please add GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password) to backend/.env and restart the backend.',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  const key = isGmailConfigured()
    ? `gmail:${env.gmailUser}:${env.gmailAppPassword.length}`
    : `smtp:${env.smtpHost}:${env.smtpPort}:${env.smtpUser}`;

  if (!cachedTransporter || cachedKey !== key) {
    if (isGmailConfigured()) {
      // Gmail SMTP with STARTTLS on port 587
      cachedTransporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false, // STARTTLS upgrade
        requireTLS: true,
        auth: {
          user: env.gmailUser,
          pass: env.gmailAppPassword,
        },
        connectionTimeout: 12000,
        greetingTimeout: 12000,
        socketTimeout: 18000,
      });
    } else {
      cachedTransporter = nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        requireTLS: !env.smtpSecure,
        auth: {
          user: env.smtpUser,
          pass: env.smtpPass,
        },
        connectionTimeout: 12000,
        greetingTimeout: 12000,
        socketTimeout: 18000,
      });
    }
    cachedKey = key;
  }

  return cachedTransporter;
}

function mapSmtpError(err: unknown): AppError {
  const e = err as { code?: string; responseCode?: number } | null;
  if (e?.code === 'EAUTH' || e?.responseCode === 535 || e?.responseCode === 534) {
    return new AppError(
      'Gmail SMTP authentication failed. Verify GMAIL_USER and ensure GMAIL_APP_PASSWORD is a valid 16-character Google App Password (not your regular Gmail password).',
      502,
      'SMTP_AUTH_FAILED'
    );
  }
  if (e?.code === 'ETIMEDOUT' || e?.code === 'ESOCKET' || e?.code === 'ECONNECTION') {
    return new AppError(
      'Could not connect to Gmail SMTP server (smtp.gmail.com:587). Check your network/firewall and try again.',
      502,
      'SMTP_CONNECTION_FAILED'
    );
  }
  return new AppError(
    'Unable to send verification email right now. Please try again shortly.',
    502,
    'EMAIL_DELIVERY_FAILED'
  );
}

/**
 * Verifies SMTP connectivity without sending mail or logging credentials.
 */
export async function verifyEmailTransporter(): Promise<{
  configured: boolean;
  provider: string;
  reachable: boolean;
}> {
  const provider = getEmailProviderLabel();
  if (!isEmailConfigured()) {
    return { configured: false, provider, reachable: false };
  }
  try {
    await getTransporter().verify();
    return { configured: true, provider, reachable: true };
  } catch {
    return { configured: true, provider, reachable: false };
  }
}

/**
 * Sends a real 6-digit password verification OTP via Gmail SMTP.
 * Never logs or exposes the OTP code or SMTP credentials.
 */
export async function sendPasswordResetOtpEmail(input: {
  to: string;
  name: string;
  otp: string;
  expiresMinutes: number;
}): Promise<void> {
  const transporter = getTransporter();
  const safeName = input.name.replace(/[<>&"]/g, '');
  const fromAddress = isGmailConfigured()
    ? `Krikbuzz Live <${env.gmailUser}>`
    : env.smtpFrom;

  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to verify your email and recover your Krikbuzz Live account.',
    '',
    `Your 6-digit verification OTP is: ${input.otp}`,
    '',
    `This OTP expires in ${input.expiresMinutes} minutes and can only be used once.`,
    'Do not share this code with anyone.',
    '',
    'If you did not request this, you can safely ignore this email — your password will remain unchanged.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#081326;color:#f5f8ff;border-radius:10px;border:1px solid #243b5c;">
      <div style="font-size:18px;font-weight:700;letter-spacing:0.06em;margin-bottom:18px;">
        KRIKBUZZ <span style="color:#f05260;">LIVE</span>
      </div>
      <h1 style="font-size:20px;margin:0 0 10px;color:#ffffff;">Verify Your Email</h1>
      <p style="font-size:14px;line-height:1.5;color:#dfe7f3;margin:0 0 18px;">
        Hi ${safeName}, use the 6-digit verification code below to verify your email address for Krikbuzz Live.
      </p>
      <div style="margin:20px 0;padding:16px;background:#0d1a30;border:1px solid #4b7bff;border-radius:8px;text-align:center;">
        <span style="font-family:'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:0.35em;color:#83cfff;">
          ${input.otp}
        </span>
      </div>
      <p style="font-size:12.5px;line-height:1.5;color:#c0ccdd;margin:16px 0 0;">
        This code expires in <strong>${input.expiresMinutes} minutes</strong> and can only be used once. Do not share it with anyone.
      </p>
      <p style="font-size:11.5px;line-height:1.5;color:#95a8c0;margin:12px 0 0;">
        If you did not request this verification code, you can safely ignore this email — your password will remain unchanged.
      </p>
    </div>
  `.trim();

  try {
    await transporter.sendMail({
      from: fromAddress,
      to: input.to,
      subject: 'Your Krikbuzz Live Verification OTP',
      text,
      html,
    });
  } catch (err) {
    throw mapSmtpError(err);
  }
}

/**
 * Preserved legacy reset-link sender for backwards compatibility.
 * Never logs or exposes reset tokens.
 */
export async function sendPasswordResetEmail(input: {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<void> {
  const transporter = getTransporter();
  const safeName = input.name.replace(/[<>&"]/g, '');
  const fromAddress = isGmailConfigured()
    ? `Krikbuzz Live <${env.gmailUser}>`
    : env.smtpFrom;

  try {
    await transporter.sendMail({
      from: fromAddress,
      to: input.to,
      subject: 'Reset your Krikbuzz Live password',
      text: `Hi ${safeName},\n\nOpen this link within ${input.expiresMinutes} minutes to reset your Krikbuzz Live password:\n${input.resetUrl}\n`,
      html: `<p>Hi ${safeName},</p><p><a href="${input.resetUrl}">Reset Password</a> (expires in ${input.expiresMinutes} minutes).</p>`,
    });
  } catch (err) {
    throw mapSmtpError(err);
  }
}
