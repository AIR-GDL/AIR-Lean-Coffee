## 1. Setup and config
- [x] 1.1 Add `better-auth` and `nodemailer` dependencies with `bun add` (no install in this proposal step)
- [x] 1.2 Add env variable names to `.env.local.example` (no values): `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `EMAIL_PROVIDER`, `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `RESEND_API_KEY`.
- [ ] 1.3 Validate the new variables at startup in `src/lib/environment.ts` style, without logging values, and check that `EMAIL_PROVIDER=console` is only accepted when `APP_ENV=develop`
- [x] 1.4 Keep `mongoose` and the auth package in `serverExternalPackages` if needed in `next.config.ts`

## 2. Email delivery
- [x] 2.1 Add `sendEmail()` in `src/lib/email/` with the `console`, `smtp` (nodemailer) and `resend` (HTTP API via `fetch`, no SDK) providers
- [ ] 2.2 Write verification, reset, resend-verification and duplicate-sign-up notice email templates in English
- [ ] 2.3 Check the provider switch by changing `EMAIL_PROVIDER` only, without code edits
- [x] 2.4 Make `sendEmail()` log a configuration error and send nothing when `EMAIL_PROVIDER=console` outside `APP_ENV=develop`, or when the selected provider is missing a required variable

## 3. Better Auth server
- [x] 3.1 Add `src/lib/auth.ts` with the MongoDB adapter on the `connectDB()` connection
- [x] 3.2 Enable email and password with verification required before sign-in
- [x] 3.3 Set verification expiry to 24 hours, reset expiry to 1 hour, session expiry to 7 days and session refresh to once a day
- [x] 3.4 Add the global sign-up domain check in the sign-up hook, reading `signupAllowedDomains` from `getOrCreateGlobalSettings()`; an empty list allows any domain; matching is case-insensitive and exact
- [x] 3.5 Add duplicate-email detection on sign-up, the notice email to the account owner, and a non-revealing forgot-password response
- [x] 3.6 Link each verified auth account to the app `User` by lowercased email, creating the app user when none exists
- [x] 3.7 Mount `src/app/api/auth/[...all]/route.ts` and enable built-in rate limits on auth endpoints
- [x] 3.8 Add `src/lib/auth-client.ts` for the client
- [x] 3.9 Add `src/lib/session.ts` returning the session user or 401, used by every route
- [ ] 3.10 Add a shared domain-matching helper (lowercased part after the last `@`, exact equality) used by the global sign-up check and the board checks

## 4. UI screens
- [x] 4.1 Build Sign in and Sign up from the login-04 layout in `src/components/login-form.tsx`
- [ ] 4.2 Build Check your email and Resend verification
- [ ] 4.3 Build Verify result for success and expired links
- [x] 4.4 Build Forgot password and Reset password
- [ ] 4.5 Add "Sign out" to the sidebar user menu that ends the server session
- [x] 4.6 Remove the `sessionStorage` identity (`lean-coffee-user`) and redirect signed-out users to Sign in
- [ ] 4.7 Add the global `signupAllowedDomains` field to the admin-only Settings panel (`src/components/SettingsDialog.tsx`), with a plain-language help text and a warning when the list is empty
- [ ] 4.8 Add the per-board `allowedEmailDomains` field to the board settings, visible to board admins, with the "This board is limited to @... accounts" message for refused joins

## 5. Migrate API routes to sessions
- [x] 5.1 Boards routes (`src/app/api/boards/`): resolve the caller from the session and check membership and admin rights in the database
- [x] 5.2 Topics routes (`src/app/api/topics/`), including votes and timer updates
- [x] 5.3 Users routes (`src/app/api/users/`)
- [x] 5.4 Settings routes (`src/app/api/settings/`)
- [x] 5.5 Wiki routes (`src/app/api/boards/[slug]/wiki/`)
- [x] 5.6 Wrapped routes (`src/app/api/**/wrapped*`)
- [x] 5.7 Reports routes (`src/app/api/**/reports*`)
- [x] 5.8 Bugs routes (`src/app/api/bugs/`)
- [x] 5.9 Pusher routes (`src/app/api/pusher/`), covered in group 6
- [x] 5.10 Update `src/lib/api.ts` to stop sending `X-User-Info`, `X-Requested-By-Email` and body `email` or `requestedByEmail`
- [x] 5.11 Remove the identity fields from request bodies and response handling in the client hooks (`src/hooks/`)
- [x] 5.12 Global settings route (`src/app/api/global-settings/route.ts`): accept `signupAllowedDomains` from admins only, validate each entry as a plain domain at the route boundary, lowercase, reject duplicates, and return 403 for non-admins
- [x] 5.13 Board settings route under `src/app/api/boards/`: accept `allowedEmailDomains` from board admins only, with the same validation, checked against the board admin list in the database
- [x] 5.14 Board join route under `src/app/api/boards/`: when `allowedEmailDomains` is set, require a verified session email whose domain matches, otherwise respond 403 with "This board is limited to @<domains> accounts"
- [x] 5.15 Topic creation and vote routes: apply the same board domain check to every action that writes for a member, so a member who no longer matches the list is refused

## 6. Real-time auth
- [x] 6.1 `/api/pusher/auth` returns 401 without a session and 403 for a board the user does not belong to
- [x] 6.2 `POST /api/pusher/event` uses the session and ignores client-sent identity
- [x] 6.3 Keep the channel and event names in `src/lib/realtime.ts` unchanged

## 7. Migration script
- [ ] 7.1 Add `scripts/migrate-auth.ts` that creates indexes and links auth accounts to app users by lowercased email
- [x] 7.2 Require `APP_ENV` and `--confirm=<dbName>` equal to `MONGODB_DB_NAME` before any write, as the board migration does
- [x] 7.3 Stop without writing when duplicate lowercased emails exist in the app `User` collection
- [x] 7.4 Add `migrate:auth` to `package.json`
- [x] 7.5 Add a `--dry-run` mode that reports the planned indexes, links and duplicates and writes nothing
- [x] 7.6 Document that staging and production runs happen only after explicit user confirmation of the target

## 8. Docs and release 5.0.0
- [x] 8.1 Document every new variable per environment (develop, staging, production, Vercel Preview and Production) in `docs/ENVIRONMENTS.md`, and state that `EMAIL_PROVIDER=console` is develop only
- [x] 8.2 Add the Gmail app-password setup steps for the free SMTP provider in `docs/ENVIRONMENTS.md`
- [x] 8.3 Add the Resend setup steps (API key, verified sender domain, `EMAIL_FROM`) in `docs/ENVIRONMENTS.md`
- [x] 8.4 Document the global sign-up list and the per-board list in the admin notes: where to set them, the matching rule, and the empty-list behavior
- [x] 8.5 Bump `package.json` and `src/lib/version.ts` to 5.0.0
- [x] 8.6 Add a CHANGELOG 5.0.0 section with a "Breaking Changes" subsection and the Vercel steps
- [x] 8.7 Tell users in release notes that they must sign in again after deploy, and that admins must set the global sign-up list to `improving.com` for the current deployment

## 9. Verification
- [ ] 9.1 `bunx tsc --noEmit`, `bun run lint` compared with the known baseline, and `bun run build`
- [ ] 9.2 Sign-up with an allowed domain, a disallowed domain, and an existing email; with the global list empty and with it set to `improving.com`
- [ ] 9.3 Verification, expired link, resend, forgot password (same message for known and unknown emails), and reset
- [ ] 9.4 Requests without a session get 401, and spoofed identity headers and body fields are ignored
- [ ] 9.5 Presence auth denies a board the user does not belong to
- [ ] 9.6 Send a real verification email through SMTP and confirm delivery to an `@improving.com` inbox (spam filtering check)
- [ ] 9.7 Two-user check: two accounts on two boards, votes and realtime updates work, and each user sees only their boards
- [ ] 9.8 Board domain checks: an unrestricted board accepts any verified user; a limited board accepts a matching user and refuses a non-matching one with the expected message; an unverified user is refused
- [ ] 9.9 Non-admins get 403 when changing the global or board domain lists
- [ ] 9.10 Run `scripts/migrate-auth.ts --dry-run` and then the real run on develop, and confirm existing users keep their votes and boards. Staging and production runs wait for explicit user confirmation of the target
