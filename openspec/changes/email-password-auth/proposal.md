## Why

Login today is a name and an email with no password and no server session. The signed-in user is stored in `sessionStorage` under `lean-coffee-user`, and the server trusts the `X-User-Info` and `X-Requested-By-Email` headers and the `email` and `requestedByEmail` body fields. Anyone who knows a person's email can act as that person: vote, edit topics, or change board settings.

Users sign in with their own email and password. The app is domain-agnostic: any email can register, unless an admin restricts sign-up to certain domains. The current deployment restricts sign-up to `@improving.com`, because that domain lives in a Microsoft 365 tenant that the team cannot configure, so single sign-on is not an option. The app needs its own email and password accounts with verification and password reset, and the server needs to decide who the caller is from a real session.

This is a breaking change for every client and every API caller, so it ships as release 5.0.0.

## What Changes

- **BREAKING:** Add Better Auth (`better-auth`) with email and password sign-in. It is mounted at `src/app/api/auth/[...all]/route.ts` and uses its MongoDB adapter on the existing connection from `src/lib/mongodb.ts`. Its auth collections (users, sessions, accounts, verification tokens) are new and separate from the app `User` model.
- Each auth account links to the existing app `User` by lowercased email, so votes, board memberships, admin roles and history are kept.
- **Global sign-up domain allowlist as a setting, not an env var.** A new field `signupAllowedDomains: string[]` on the existing `GlobalSettings` model (`src/models/GlobalSettings.ts`) is edited by an admin in the Settings panel (`src/components/SettingsDialog.tsx`, served by `src/app/api/global-settings/route.ts`). An empty list means anyone with any email can sign up. The current deployment sets it to `improving.com`.
- **Per-board email domain restriction.** A new field `allowedEmailDomains: string[]` on the `Board` model (`src/models/Board.ts`) is edited by board admins in the board settings. An empty list means anyone signed in can join the board. When the list is set, joining the board, creating topics and voting require a verified email whose domain is in the list. Other users see "This board is limited to @improving.com accounts".
- Domain matching is case-insensitive on the part after `@` and exact (no subdomain wildcard). The same matching rule applies to the global list and the board list.
- Email verification is required before the first sign-in. The user can ask for a new verification link.
- Forgot password and reset password work through an email link. Verification links expire after 24 hours and reset links after 1 hour.
- Sign-up detects an email that already has an account. It shows "Sign in" or "Reset password" on screen and sends a short notice email to the account owner. The forgot-password screen always shows the same message, so it does not reveal whether an account exists.
- Existing users who have no password yet sign up with their email. After verification, their new credentials link to their existing app `User`.
- Email sending goes through a small `sendEmail()` interface. The provider is chosen by the `EMAIL_PROVIDER` variable: `console` (logs the link, develop only), `smtp` through nodemailer (free MVP: a dedicated Gmail account with an app password), or `resend` (HTTP API called with `fetch`, no SDK, using `RESEND_API_KEY`). Switching provider needs no code change.
- New environment variables: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_PROVIDER`, `EMAIL_FROM` and, for SMTP, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and, for Resend, `RESEND_API_KEY`. They are documented by name in `.env.local.example` and `docs/ENVIRONMENTS.md`, per environment.
- **BREAKING:** Identity comes from the server session. Every API route resolves the caller with `auth.api.getSession({ headers })` instead of trusting headers or body emails. Pusher presence auth (`src/app/api/pusher/auth/route.ts`) and `POST /api/pusher/event` also use the session. The `sessionStorage` identity, `X-User-Info`, `X-Requested-By-Email` and the body `email` and `requestedByEmail` fields are removed. Admin and membership checks stay database-backed.
- New screens built with shadcn, reusing the login-04 layout in `src/components/login-form.tsx`: Sign in, Sign up, Check your email, Verify result, Forgot password, Reset password and Resend verification.
- Auth endpoints get rate limiting through Better Auth's built-in limiter.
- Sign out in the sidebar user menu ends the server session. Sessions last 7 days and are refreshed once a day while the user is active.
- Migration script `scripts/migrate-auth.ts`, exposed as the `migrate:auth` package script. It supports `--dry-run`. It only prepares indexes and links auth accounts to app users. It follows the `APP_ENV` and `--confirm=<dbName>` guard used by the board migration. It runs on develop first. It is never run against staging or production without explicit confirmation from the user.
- **BREAKING:** Release 5.0.0. Bump `package.json` and `src/lib/version.ts`, add a CHANGELOG section with a "Breaking Changes" subsection, and list the steps for the Vercel Preview and Production environments.

## Capabilities

### New Capabilities

- `email-password-auth`: Email and password accounts with configurable sign-up domains (global and per board), email verification, password reset, server-side sessions and a configurable email provider.

## Impact

- `package.json`, `src/lib/version.ts`, `CHANGELOG.md`, `.env.local.example`, `docs/ENVIRONMENTS.md`
- `src/lib/auth.ts` (new), `src/lib/auth-client.ts` (new), `src/lib/email/` (new: `sendEmail()` and the console, SMTP and Resend providers), `src/lib/mongodb.ts` (adapter wiring only)
- `src/models/GlobalSettings.ts` (new `signupAllowedDomains` field), `src/models/Board.ts` (new `allowedEmailDomains` field), `src/types` (matching types)
- `src/app/api/global-settings/route.ts` (validate and save `signupAllowedDomains`, admin only), board settings route under `src/app/api/boards/` (validate and save `allowedEmailDomains`, board admins only), board join route under `src/app/api/boards/` (domain check)
- `src/components/SettingsDialog.tsx` (global domain field) and the board settings UI (per-board domain field)
- `src/app/api/auth/[...all]/route.ts` (new), `src/app/api/pusher/auth/route.ts`, `src/app/api/pusher/event/route.ts`
- Every route under `src/app/api/` that reads the caller: boards, topics, users, settings, wiki, wrapped, reports, bugs and pusher
- `src/lib/api.ts`, `src/lib/session.ts` (identity helper), the sidebar user menu, `src/components/login-form.tsx` and the new auth screens under `src/app/`
- `scripts/migrate-auth.ts` (new), `next.config.ts` only if the auth package needs to be listed in `serverExternalPackages`
