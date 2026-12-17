export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export interface ActionEmailInput {
  name: string;
  url: string;
}

export interface AccountExistsNoticeInput {
  name: string;
  signInUrl: string;
  resetUrl: string;
}

const APP_NAME = 'Lean Coffee';
const BRAND_COLOR = '#005596';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderButton(label: string, url: string): string {
  return `<a href="${escapeHtml(url)}" style="display:inline-block;background-color:${BRAND_COLOR};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;">${escapeHtml(label)}</a>`;
}

// Shared layout: header with the app name, one body block, and a plain footer
function renderLayout(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f8;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#ffffff;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:${BRAND_COLOR};color:#ffffff;padding:16px 24px;font-size:18px;font-weight:700;">${APP_NAME}</td>
            </tr>
            <tr>
              <td style="padding:24px;font-size:15px;line-height:1.5;">${bodyHtml}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function verifyEmail({ name, url }: ActionEmailInput): EmailContent {
  const greeting = `Hi ${name},`;

  return {
    subject: `Verify your email for ${APP_NAME}`,
    html: renderLayout(`
      <p>${escapeHtml(greeting)}</p>
      <p>Confirm your email address to finish creating your account.</p>
      <p>${renderButton('Verify email', url)}</p>
      <p style="font-size:13px;color:#6b7280;">If you did not create an account, you can ignore this email.</p>
    `),
    text: [
      greeting,
      '',
      'Confirm your email address to finish creating your account:',
      url,
      '',
      'If you did not create an account, you can ignore this email.',
    ].join('\n'),
  };
}

export function resetPassword({ name, url }: ActionEmailInput): EmailContent {
  const greeting = `Hi ${name},`;

  return {
    subject: `Reset your ${APP_NAME} password`,
    html: renderLayout(`
      <p>${escapeHtml(greeting)}</p>
      <p>We received a request to reset your password. The link expires in one hour.</p>
      <p>${renderButton('Reset password', url)}</p>
      <p style="font-size:13px;color:#6b7280;">If you did not request this, you can ignore this email and your password will stay the same.</p>
    `),
    text: [
      greeting,
      '',
      'We received a request to reset your password. The link expires in one hour:',
      url,
      '',
      'If you did not request this, you can ignore this email and your password will stay the same.',
    ].join('\n'),
  };
}

export function accountExistsNotice({ name, signInUrl, resetUrl }: AccountExistsNoticeInput): EmailContent {
  const greeting = `Hi ${name},`;

  return {
    subject: `An account already exists for this email`,
    html: renderLayout(`
      <p>${escapeHtml(greeting)}</p>
      <p>Someone tried to create a ${APP_NAME} account with this email address, but an account already exists.</p>
      <p>${renderButton('Sign in', signInUrl)}</p>
      <p>Forgot your password? <a href="${escapeHtml(resetUrl)}" style="color:${BRAND_COLOR};">Reset it here</a>.</p>
      <p style="font-size:13px;color:#6b7280;">If this was not you, you can ignore this email.</p>
    `),
    text: [
      greeting,
      '',
      `Someone tried to create a ${APP_NAME} account with this email address, but an account already exists.`,
      '',
      'Sign in:',
      signInUrl,
      '',
      'Forgot your password? Reset it here:',
      resetUrl,
      '',
      'If this was not you, you can ignore this email.',
    ].join('\n'),
  };
}
