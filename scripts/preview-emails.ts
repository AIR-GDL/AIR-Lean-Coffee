// Dev-only helper: renders the auth email templates with sample data to HTML files for a visual check.
// Run with: bun run scripts/preview-emails.ts [output-dir] [brand-color]   (defaults to <tmpdir>/lean-coffee-email-preview)
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMAIL_LOGO_CID, EMAIL_LOGO_PNG_BASE64 } from '../src/lib/server/emailLogo';
import { accountExistsNotice, resetPassword, verifyEmail } from '../src/lib/server/emailTemplates';

const OUTPUT_DIR = process.argv[2] ?? join(tmpdir(), 'lean-coffee-email-preview');
const SAMPLE_NAME = 'Carlos Diaz';
const BASE_URL = 'http://localhost:3000';
// Browsers can't resolve cid: references, so the preview inlines the logo as a data URI.
const LOGO_DATA_URI = `data:image/png;base64,${EMAIL_LOGO_PNG_BASE64}`;

mkdirSync(OUTPUT_DIR, { recursive: true });

const brandColor = process.argv[3];

const previews = {
  verify: verifyEmail({ name: SAMPLE_NAME, url: `${BASE_URL}/api/auth/verify-email?token=sample-token`, brandColor }),
  reset: resetPassword({ name: SAMPLE_NAME, url: `${BASE_URL}/reset-password?token=sample-token`, brandColor }),
  exists: accountExistsNotice({
    name: SAMPLE_NAME,
    signInUrl: `${BASE_URL}/sign-in`,
    resetUrl: `${BASE_URL}/forgot-password`,
    brandColor,
  }),
};

for (const [fileName, email] of Object.entries(previews)) {
  const filePath = join(OUTPUT_DIR, `${fileName}.html`);
  writeFileSync(filePath, email.html.replaceAll(`cid:${EMAIL_LOGO_CID}`, LOGO_DATA_URI), 'utf8');
  console.log(`${email.subject} -> ${filePath}`);
}
