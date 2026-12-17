import { contrastRatio, DEFAULT_BRAND_COLOR, isHexColor, mixHex } from '@/lib/brand';
import { EMAIL_LOGO_CID, EMAIL_LOGO_HEIGHT, EMAIL_LOGO_WIDTH } from '@/lib/server/emailLogo';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export interface ActionEmailInput {
  name: string;
  url: string;
  /** Brand color from global settings. Defaults to the app default (coffee). */
  brandColor?: string;
}

export interface AccountExistsNoticeInput {
  name: string;
  signInUrl: string;
  resetUrl: string;
  brandColor?: string;
}

const APP_NAME = 'Lean Coffee';
const TAGLINE = 'Better conversations, one cup at a time.';
const RECEIVING_NOTE = "You're receiving this because this address was used on Lean Coffee.";

const WHITE = '#ffffff';
const INK = '#1f1a16';

interface EmailTheme {
  brand: string;
  onBrand: string;
  link: string;
  page: string;
  border: string;
  title: string;
  body: string;
  muted: string;
}

// Every email color is derived from the brand color, like the app derives its variants with color-mix.
function buildTheme(brandColor: string | undefined): EmailTheme {
  const brand = brandColor && isHexColor(brandColor) ? brandColor.toLowerCase() : DEFAULT_BRAND_COLOR;
  const onBrand = contrastRatio(brand, WHITE) >= 4.5 ? WHITE : INK;
  const link = contrastRatio(brand, WHITE) >= 4.5 ? brand : mixHex(brand, INK, 0.55);

  return {
    brand,
    onBrand,
    link,
    page: mixHex(brand, WHITE, 0.05),
    border: mixHex(brand, WHITE, 0.16),
    title: mixHex(brand, INK, 0.25),
    body: mixHex(brand, '#3f3a36', 0.18),
    muted: mixHex(brand, '#7a746f', 0.15),
  };
}

// Email clients ignore web fonts unless they are loaded, so the stack falls back to system fonts.
const FONT_STACK = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// One type scale for every email, so sizes never drift between blocks.
const TYPE = {
  title: 'font-size:24px;line-height:32px;font-weight:700;',
  body: 'font-size:16px;line-height:26px;font-weight:400;',
  button: 'font-size:15px;line-height:20px;font-weight:600;',
  small: 'font-size:14px;line-height:22px;font-weight:400;',
  footer: 'font-size:12px;line-height:18px;font-weight:400;',
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function textStyle(type: keyof typeof TYPE, color: string, margin = '0'): string {
  return `margin:${margin};font-family:${FONT_STACK};${TYPE[type]}color:${color};`;
}

function renderLink(theme: EmailTheme, label: string, url: string): string {
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:${theme.link};text-decoration:underline;">${escapeHtml(label)}</a>`;
}

function renderTitle(theme: EmailTheme, title: string): string {
  return `<h1 style="${textStyle('title', theme.title, '0 0 20px 0')}">${escapeHtml(title)}</h1>`;
}

function renderParagraph(theme: EmailTheme, text: string): string {
  return `<p style="${textStyle('body', theme.body, '0 0 16px 0')}">${escapeHtml(text)}</p>`;
}

// Bulletproof button: a table cell with bgcolor so Outlook desktop keeps the fill.
function renderButton(theme: EmailTheme, label: string, url: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 32px 0;">
                  <tr>
                    <td align="center" bgcolor="${theme.brand}" style="border-radius:8px;background-color:${theme.brand};">
                      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-family:${FONT_STACK};${TYPE.button}color:${theme.onBrand};text-decoration:none;border-radius:8px;background-color:${theme.brand};">${escapeHtml(label)}</a>
                    </td>
                  </tr>
                </table>`;
}

interface DetailsInput {
  theme: EmailTheme;
  url: string;
  lines: string[];
}

// Secondary block under a divider: the plain link fallback plus short notes, all in the small size.
function renderDetails({ theme, url, lines }: DetailsInput): string {
  const notes = lines.map((line) => `<p style="${textStyle('small', theme.muted, '12px 0 0 0')}">${line}</p>`).join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="border-top:1px solid ${theme.border};padding-top:24px;">
                      <p style="${textStyle('small', theme.muted)}">Button not working? Paste this link into your browser:</p>
                      <p style="${textStyle('small', theme.link, '4px 0 0 0')}word-break:break-all;overflow-wrap:anywhere;">${renderLink(theme, url, url)}</p>
                      ${notes}
                    </td>
                  </tr>
                </table>`;
}

interface LayoutInput {
  theme: EmailTheme;
  title: string;
  bodyHtml: string;
  footerNote: string;
}

// Shared layout: latte background, the app logo, a light card and a muted footer.
function renderLayout({ theme, title, bodyHtml, footerNote }: LayoutInput): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light">
    <title>${escapeHtml(title)}</title>
    <style>
      :root { color-scheme: light only; }
      @media only screen and (max-width: 600px) {
        .lc-outer { padding: 24px 12px !important; }
        .lc-card { padding: 32px 24px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:${theme.page};" bgcolor="${theme.page}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${theme.page}" style="background-color:${theme.page};">
      <tr>
        <td align="center" class="lc-outer" style="padding:40px 16px;">
          <table role="presentation" width="520" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:520px;">
            <tr>
              <td align="center" style="padding:0 0 24px 0;">
                <img src="cid:${EMAIL_LOGO_CID}" width="${EMAIL_LOGO_WIDTH}" height="${EMAIL_LOGO_HEIGHT}" alt="${APP_NAME}" style="display:block;width:${EMAIL_LOGO_WIDTH}px;height:auto;border:0;outline:none;text-decoration:none;font-family:${FONT_STACK};${TYPE.title}color:${theme.title};">
              </td>
            </tr>
            <tr>
              <td class="lc-card" bgcolor="${WHITE}" style="padding:40px;background-color:${WHITE};border:1px solid ${theme.border};border-radius:16px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:24px 24px 0 24px;">
                <p style="${textStyle('footer', theme.muted)}">${escapeHtml(footerNote)}</p>
                <p style="${textStyle('footer', theme.muted, '4px 0 0 0')}">${escapeHtml(RECEIVING_NOTE)}</p>
                <p style="${textStyle('footer', theme.link, '16px 0 0 0')}font-weight:600;">${APP_NAME} · ${escapeHtml(TAGLINE)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function verifyEmail({ name, url, brandColor }: ActionEmailInput): EmailContent {
  const theme = buildTheme(brandColor);
  const title = 'Confirm your email';
  const greeting = `Hi ${name},`;
  const intro = 'Thanks for joining Lean Coffee. Confirm your email address to finish creating your account.';
  const expiry = 'This link expires in 24 hours.';
  const ignoreNote = "If you didn't create an account, you can ignore this email.";

  return {
    subject: `Confirm your email for ${APP_NAME}`,
    html: renderLayout({
      theme,
      title,
      bodyHtml: `${renderTitle(theme, title)}
                ${renderParagraph(theme, greeting)}
                ${renderParagraph(theme, intro)}
                ${renderButton(theme, 'Confirm email', url)}
                ${renderDetails({ theme, url, lines: [escapeHtml(expiry)] })}`,
      footerNote: ignoreNote,
    }),
    text: [greeting, '', intro, '', url, '', expiry, '', ignoreNote].join('\n'),
  };
}

export function resetPassword({ name, url, brandColor }: ActionEmailInput): EmailContent {
  const theme = buildTheme(brandColor);
  const title = 'Reset your password';
  const greeting = `Hi ${name},`;
  const intro = 'We received a request to reset your Lean Coffee password. Choose a new one with the button below.';
  const expiry = 'This link expires in 1 hour.';
  const ignoreNote = "If you didn't ask for this, you can ignore this email. Your password stays the same.";

  return {
    subject: `Reset your ${APP_NAME} password`,
    html: renderLayout({
      theme,
      title,
      bodyHtml: `${renderTitle(theme, title)}
                ${renderParagraph(theme, greeting)}
                ${renderParagraph(theme, intro)}
                ${renderButton(theme, 'Reset password', url)}
                ${renderDetails({ theme, url, lines: [escapeHtml(expiry)] })}`,
      footerNote: ignoreNote,
    }),
    text: [greeting, '', intro, '', url, '', expiry, '', ignoreNote].join('\n'),
  };
}

export function accountExistsNotice({ name, signInUrl, resetUrl, brandColor }: AccountExistsNoticeInput): EmailContent {
  const theme = buildTheme(brandColor);
  const title = 'You already have an account';
  const greeting = `Hi ${name},`;
  const intro = `Someone tried to create a ${APP_NAME} account with this email address. You already have one, so you can sign in.`;
  const ignoreNote = "If this wasn't you, you can ignore this email.";

  return {
    subject: 'Someone tried to sign up with your email',
    html: renderLayout({
      theme,
      title,
      bodyHtml: `${renderTitle(theme, title)}
                ${renderParagraph(theme, greeting)}
                ${renderParagraph(theme, intro)}
                ${renderButton(theme, 'Sign in', signInUrl)}
                ${renderDetails({ theme, url: signInUrl, lines: [`Forgot your password? ${renderLink(theme, 'Reset it here', resetUrl)}.`] })}`,
      footerNote: ignoreNote,
    }),
    text: [greeting, '', intro, '', `Sign in: ${signInUrl}`, `Forgot your password? Reset it: ${resetUrl}`, '', ignoreNote].join('\n'),
  };
}
