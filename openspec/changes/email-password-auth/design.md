## Context

- Identity is client-side today (see CLAUDE.md, "Identity is client-side"). There is no server session, so any API caller can claim any email.
- Real-time events travel on `lean-coffee-<boardId>` and presence on `presence-lean-coffee-<boardId>`. Presence auth currently trusts `X-User-Info`.
- Data is scoped by board. Membership and admin lists live on the `Board` document and the app `User` model.
- Global settings are a singleton document (`key: 'global'`) in `src/models/GlobalSettings.ts`, read and written through `src/app/api/global-settings/route.ts` and shown in `src/components/SettingsDialog.tsx`.
- The team cannot change the Microsoft 365 tenant that hosts `@improving.com`, so SSO and tenant-level settings are out of reach.
- The app runs on Vercel with a Preview environment (staging database) and a Production environment (`lean-coffee`). Local development uses `develop`.

Exact Better Auth APIs (config keys, adapter setup, `auth.api.getSession`, rate-limit options, verification and reset hooks) must be checked against current docs with context7 at implementation time. This design names the intended shape, not the final code.

## Goals / Non-Goals

**Goals**

- The server decides who the caller is from a verified session, never from a header or body field.
- Users create their own account with an email and a password, verify the email, and reset the password by email.
- Admins decide which email domains may sign up (globally) and which may join each board.
- Existing app users keep their votes, boards, roles and history.
- Email delivery can move from console to SMTP to Resend through configuration only.

**Non-Goals**

- Single sign-on, OAuth providers or magic links.
- Role management changes. Board admins and membership rules stay as they are.
- Private Pusher channels. Board channels stay public, and presence auth checks the session and membership.
- Per-user or per-email allowlists. Only domains are configurable.

## Decisions

### Better Auth instead of NextAuth (Auth.js)

Better Auth ships email and password, email verification, password reset, rate limiting and a MongoDB adapter in one package. NextAuth needs extra work for email and password flows and for verification and reset tokens. Better Auth is the smaller set of pieces to own for an internal MVP.

### Keep the app `User` model and link by email

Replacing the app `User` with the auth user would touch votes (`votedBy`), board membership and admin lists in many collections. Instead, Better Auth owns its own user, session, account and verification collections. Each auth account stores the lowercased email. A link step (in the migration and on first verified sign-in) finds or creates the app `User` with that email. Board data keeps referencing the app `User` as it does now.

Trade-off: two user records per person. The link is by lowercased email, so the email must be unique and normalized on both sides. The migration script checks for duplicates and stops if it finds any.

### Domain allowlists: global setting and per-board setting

Domain rules are data, not environment variables, so an admin changes them in the app without a redeploy.

- **Global sign-up list.** `signupAllowedDomains: string[]` on `GlobalSettings`, edited by an admin in the Settings panel. It is checked on the server in the sign-up hook, reading the singleton through `getOrCreateGlobalSettings()`. An empty list means any email domain may sign up. The current deployment sets it to `improving.com`. The client check is only a hint.
- **Per-board list.** `allowedEmailDomains: string[]` on `Board`, edited by board admins in the board settings. An empty list means anyone signed in can join the board. When the list is set, the join route, and every route that creates topics or votes in that board, require a verified email whose domain is in the list. Others get the message "This board is limited to @improving.com accounts" (the message lists the allowed domains).
- **Matching rule (both lists).** Take the part of the email after the last `@`, lowercase it, and compare it for equality with each entry. Entries are stored lowercased and without a leading `@`. There is no subdomain wildcard, so `mail.improving.com` does not match `improving.com`.
- **Validation.** Routes validate each entry as a plain domain (letters, digits, dots and hyphens) and reject duplicates, at the route boundary.

The board list does not replace membership. A user who is already a member keeps access only while their verified email still matches the list, so an admin who narrows the list removes access for other domains on their next request.

Trade-off: the global list and the board list are two places to check. The sign-up hook only reads the global list. Board checks only read the board list. Both are documented in the admin UI so that the rules are visible.

### Email provider abstraction

`sendEmail({ to, subject, html, text })` is the only function the auth code calls. The provider comes from `EMAIL_PROVIDER`:

- `console` logs the verification and reset links to the server log. It is allowed only when `APP_ENV=develop`. No mail is sent and no secret is needed.
- `smtp` uses nodemailer. For the free MVP, this is a dedicated Gmail account with an app password. Gmail allows about 500 messages a day to regular accounts, which is enough for an internal MVP.
- `resend` calls the Resend HTTP API with `fetch`, with no SDK. It needs `RESEND_API_KEY` and a verified sender domain in `EMAIL_FROM`.

If `EMAIL_PROVIDER` is `console` and `APP_ENV` is not `develop`, or a required variable for the chosen provider is missing, `sendEmail()` logs a configuration error and sends nothing. The sign-up and reset flows then report that email is unavailable.

Risk for SMTP: messages from a Gmail account to a Microsoft 365 tenant can be filtered as spam. Delivery must be tested to an `@improving.com` inbox before rollout. If it fails, the next step is `resend` with a sending domain, not a change to the auth code.

### Session cookies and lifetime

Better Auth sets an HTTP-only session cookie. Production uses `Secure` and `SameSite=Lax`. Sessions last 7 days from sign-in. While the user is active, the session is refreshed once a day, so an active user stays signed in. Sign-out deletes the session row and clears the cookie. `BETTER_AUTH_URL` must match the deployed origin, and `BETTER_AUTH_SECRET` signs cookies and tokens. It is required in every environment and never committed.

### Server identity helper

A single helper (`src/lib/session.ts`) returns `{ userId, email, name }` from `auth.api.getSession({ headers })`, or responds 401. Routes call it after `await connectDB()`. Routes that act on a board then check membership or admin rights in the database for that board, and the board domain list where the action is a join, topic creation or vote. Body `email` and `requestedByEmail` fields are removed, not just ignored.

### Real-time auth

Presence auth (`/api/pusher/auth`) returns 401 without a session. It also checks that the board exists and the session user is a member, as the board-realtime change already does for membership. `POST /api/pusher/event` uses the same helper and ignores any client-sent identity.

### Duplicate sign-up notice

When a sign-up uses an email that already has an account, the screen says the email is registered and offers "Sign in" and "Reset password". The server also sends a short notice to the account owner saying that someone tried to sign up with this address, with a link to sign in and to reset the password. The notice does not contain the password, a token or any account detail beyond the address. The sign-up response is the same for a new and an existing address only at the network level, not on screen, as decided for the internal MVP.

## Risks / Trade-offs

- **All routes change.** Nearly every route under `src/app/api/` reads the caller. A missed route keeps trusting a header. Mitigation: one helper, a grep for `X-User-Info`, `requestedByEmail` and `X-Requested-By-Email` as a completion check, and the verification tasks in group 9.
- **Pusher auth.** Presence breaks if the session cookie is not sent on the Pusher auth request. Mitigation: the client uses same-origin requests and tests two tabs on two boards.
- **Logged-out users on deploy.** Browsers that hold only `sessionStorage` identity will land on sign-in after release. This is expected. Release notes must say so.
- **Duplicate emails.** Two app users with the same lowercased email would make the link ambiguous. The migration checks first and stops on duplicates.
- **Mail deliverability.** See the SMTP note above.
- **Email enumeration.** Sign-up says "already registered" by design (requested for the internal MVP), and the owner gets a notice. Forgot password and resend always return the same message.
- **Misconfigured domain lists.** An empty global list opens sign-up to any domain. The Settings panel shows the current list and a warning when it is empty, and the release notes say to set `improving.com` on the deployment before users sign up.
- **Rate limits.** Built-in limits protect sign-in, sign-up and reset. Limits are in memory per instance on serverless, so they are a soft limit.

## Migration Plan

1. Setup: add dependencies, env variables and `.env.local.example` entries. Run on develop only. Use `EMAIL_PROVIDER=console`, which is allowed because `APP_ENV=develop`.
2. Add the `signupAllowedDomains` and `allowedEmailDomains` fields with empty defaults. Set the global list to `improving.com` on each deployment through the Settings panel after the release.
3. Ship the auth server and screens with the API routes moved to sessions in one release. The change is breaking anyway, so no dual-identity period.
4. Run `scripts/migrate-auth.ts --dry-run` on develop, then the real run with `--confirm=lean-coffee-develop`. Check links and duplicates.
5. Staging, Vercel Preview: only after the user explicitly confirms. Set `EMAIL_PROVIDER=smtp` (or `resend`). Run `scripts/migrate-auth.ts --dry-run` first, then `--confirm=lean-coffee-staging` only after the user confirms. Test delivery to an `@improving.com` inbox and the two-user check.
6. Production: only after the user explicitly confirms. Set Vercel Production variables first (`EMAIL_PROVIDER` must be `smtp` or `resend`). Run `scripts/migrate-auth.ts --dry-run`, then the migration with `--confirm=lean-coffee` only after explicit confirmation. Then deploy. Announce that users must sign in again.
7. Rollback: revert the release commit. Auth collections are additive, so the old code keeps working on the same database. The new domain fields are ignored by the old code. Users who signed up through auth keep their app `User` records.

## Decisions taken

The open questions from the first draft are settled:

- **Session lifetime:** 7 days from sign-in, refreshed once a day while the user is active.
- **Duplicate sign-up:** the sign-up screen shows the message and the server sends a short notice email to the existing account owner (see "Duplicate sign-up notice").
- **Console provider:** allowed only when `APP_ENV=develop`. Preview and Production must use `smtp` or `resend`. If not, the app logs an error and refuses to send.
- **Domain rules:** the sign-up domain list is a global setting (empty means any domain). Board join is limited by a per-board list (empty means anyone signed in). Both use case-insensitive exact domain matching.
- **Migration:** supports `--dry-run` and the `APP_ENV` plus `--confirm=<dbName>` guard. It is never run against staging or production without explicit user confirmation.
