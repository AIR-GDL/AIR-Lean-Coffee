import nodemailer, { type Transporter } from 'nodemailer';
import { EMAIL_LOGO_CID, EMAIL_LOGO_FILENAME, EMAIL_LOGO_PNG_BASE64 } from '@/lib/server/emailLogo';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const EMAIL_PROVIDERS = ['console', 'smtp', 'resend'] as const;

type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

const RESEND_API_URL = 'https://api.resend.com/emails';
const SECURE_SMTP_PORT = 465;

let cachedTransporter: Transporter | null = null;

// The templates reference the logo as cid:lean-coffee-logo, so it travels inline with the message.
function usesInlineLogo(message: EmailMessage): boolean {
  return message.html.includes(`cid:${EMAIL_LOGO_CID}`);
}

function isEmailProvider(value: string): value is EmailProvider {
  return (EMAIL_PROVIDERS as readonly string[]).includes(value);
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is not set. Check the email settings in .env.local.example.`);
  }

  return value;
}

// Resolves the provider. When EMAIL_PROVIDER is unset, only the develop environment falls back to console.
function resolveEmailProvider(): EmailProvider {
  const configuredProvider = process.env.EMAIL_PROVIDER;

  if (!configuredProvider) {
    if (process.env.APP_ENV === 'develop') {
      return 'console';
    }

    throw new Error('EMAIL_PROVIDER is not set. Use one of: console, smtp, resend.');
  }

  if (!isEmailProvider(configuredProvider)) {
    throw new Error('EMAIL_PROVIDER has an unknown value. Use one of: console, smtp, resend.');
  }

  return configuredProvider;
}

function findFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/\S+/);

  return match ? match[0] : null;
}

function getSmtpTransporter(): Transporter {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const port = Number(getRequiredEnv('SMTP_PORT'));

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error('SMTP_PORT must be a positive integer.');
  }

  cachedTransporter = nodemailer.createTransport({
    host: getRequiredEnv('SMTP_HOST'),
    port,
    secure: port === SECURE_SMTP_PORT,
    auth: {
      user: getRequiredEnv('SMTP_USER'),
      pass: getRequiredEnv('SMTP_PASSWORD'),
    },
  });

  return cachedTransporter;
}

async function sendWithConsole(message: EmailMessage): Promise<void> {
  if (process.env.APP_ENV !== 'develop') {
    console.error('[email] EMAIL_PROVIDER=console is only allowed when APP_ENV=develop. Email was not sent.');
    throw new Error('EMAIL_PROVIDER=console is only allowed when APP_ENV=develop.');
  }

  console.info(`[email] to=${message.to} subject=${message.subject}`);

  const url = findFirstUrl(message.text);

  if (url) {
    console.info(`[email] url=${url}`);
  }
}

async function sendWithSmtp(message: EmailMessage): Promise<void> {
  const transporter = getSmtpTransporter();

  await transporter.sendMail({
    from: getRequiredEnv('EMAIL_FROM'),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    attachments: usesInlineLogo(message)
      ? [
          {
            filename: EMAIL_LOGO_FILENAME,
            content: Buffer.from(EMAIL_LOGO_PNG_BASE64, 'base64'),
            contentType: 'image/png',
            cid: EMAIL_LOGO_CID,
          },
        ]
      : undefined,
  });
}

async function sendWithResend(message: EmailMessage): Promise<void> {
  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getRequiredEnv('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: getRequiredEnv('EMAIL_FROM'),
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      attachments: usesInlineLogo(message)
        ? [{ filename: EMAIL_LOGO_FILENAME, content: EMAIL_LOGO_PNG_BASE64, content_id: EMAIL_LOGO_CID }]
        : undefined,
    }),
  });

  if (!response.ok) {
    throw new Error(`Resend request failed with status ${response.status}.`);
  }
}

// Sends one transactional email through the provider chosen by EMAIL_PROVIDER. Errors are never swallowed.
export async function sendEmail({ to, subject, html, text }: EmailMessage): Promise<void> {
  const message: EmailMessage = { to, subject, html, text };
  const provider = resolveEmailProvider();

  if (provider === 'console') {
    await sendWithConsole(message);
    return;
  }

  if (provider === 'smtp') {
    await sendWithSmtp(message);
    return;
  }

  await sendWithResend(message);
}
