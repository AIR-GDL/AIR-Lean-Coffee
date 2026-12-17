## ADDED Requirements

### Requirement: Global domain-restricted sign-up
The system SHALL create an account only for an email whose domain is in the global `signupAllowedDomains` setting. An empty list SHALL allow any email domain. Admins SHALL edit this list in the Settings panel.

#### Scenario: Empty list allows any domain
- **WHEN** `signupAllowedDomains` is empty and a visitor signs up with a name, a password and an email on any domain
- **THEN** the account is created unverified and a verification email is sent

#### Scenario: Allowed domain
- **WHEN** `signupAllowedDomains` contains `improving.com` and a visitor signs up with an email ending in `@improving.com`
- **THEN** the account is created unverified and a verification email is sent

#### Scenario: Other domain when the list is set
- **WHEN** `signupAllowedDomains` is set and a visitor signs up with an email whose domain is not in the list
- **THEN** the account is not created and the response explains that the domain is not allowed

#### Scenario: Subdomain is not a match
- **WHEN** `signupAllowedDomains` contains `improving.com` and a visitor signs up with `ana@mail.improving.com`
- **THEN** the account is not created, because matching is exact and has no subdomain wildcard

#### Scenario: Email normalization
- **WHEN** a visitor signs up with `Ana.Lopez@Improving.com`
- **THEN** the account is stored with the lowercased email `ana.lopez@improving.com`, and the domain check is case-insensitive

#### Scenario: Admin edits the global list
- **WHEN** an admin saves a new `signupAllowedDomains` list in the Settings panel
- **THEN** the server validates each entry as a plain domain, stores it lowercased, rejects duplicates, and applies the list to the next sign-up

#### Scenario: Non-admin cannot edit the global list
- **WHEN** a signed-in user who is not an admin calls the global settings route to change `signupAllowedDomains`
- **THEN** the route responds 403 and stores nothing

### Requirement: Per-board email domain restriction
The system SHALL let board admins restrict a board to emails from listed domains through the per-board `allowedEmailDomains` setting. An empty list SHALL allow any signed-in user to join. When the list is set, joining the board, creating topics and voting SHALL require a verified email whose domain is in the list.

#### Scenario: Board unrestricted
- **WHEN** a board's `allowedEmailDomains` is empty and any verified user opens the board's join link
- **THEN** the user joins the board

#### Scenario: Board limited and matching user
- **WHEN** a board's `allowedEmailDomains` is `improving.com` and a verified user with `ana@improving.com` joins
- **THEN** the user joins the board

#### Scenario: Board limited and non-matching user
- **WHEN** a board's `allowedEmailDomains` is `improving.com` and a verified user with `ana@example.com` tries to join
- **THEN** the join is refused and the screen shows "This board is limited to @improving.com accounts"

#### Scenario: Board limited and unverified user
- **WHEN** a board's `allowedEmailDomains` is set and a user with an unverified email tries to join
- **THEN** the join is refused, because verification is required before any board action

#### Scenario: Non-matching existing member
- **WHEN** an admin narrows a board's list so that an existing member's domain no longer matches
- **THEN** that member can no longer create topics or vote in the board on the next request, and the response is 403 with the same message

#### Scenario: Board admin edits the board list
- **WHEN** a board admin saves `allowedEmailDomains` in the board settings
- **THEN** the server validates each entry as a plain domain, stores it lowercased, rejects duplicates, and applies the list from the next request

#### Scenario: Non-admin cannot edit the board list
- **WHEN** a member who is not a board admin tries to change `allowedEmailDomains`
- **THEN** the route responds 403 based on the board admin list in the database

### Requirement: Duplicate email on sign-up
The system SHALL detect an email that already has an account and offer the user the next step instead of creating a second account. The system SHALL also notify the account owner.

#### Scenario: Existing verified account
- **WHEN** a visitor signs up with an email that already has a verified account
- **THEN** the sign-up screen shows that the email is registered and offers "Sign in" and "Reset password", no second account is created, and a short notice is sent to the account owner that contains no password, token or other account detail

#### Scenario: Existing user without a password
- **WHEN** a visitor signs up with the email of an existing app user who has no password yet
- **THEN** the account is created with the password and the verification email is sent, and after verification the account links to the existing app user

### Requirement: Email verification required
The system SHALL NOT start a session for an account until its email is verified.

#### Scenario: Sign in before verification
- **WHEN** an unverified user signs in with the right password
- **THEN** no session is created and the user is offered "Resend verification"

#### Scenario: Verification link
- **WHEN** the user opens a verification link within 24 hours
- **THEN** the account is marked verified and the verify result screen shows success

#### Scenario: Expired verification link
- **WHEN** the user opens a verification link older than 24 hours
- **THEN** the verify result screen shows that the link expired and offers "Resend verification"

### Requirement: Resend verification
The system SHALL let an unverified user request a new verification link.

#### Scenario: Resend for an unverified account
- **WHEN** the user requests a new verification link for an unverified account
- **THEN** a new link is sent and any earlier unused link for that account stops working

#### Scenario: Resend for an unknown email
- **WHEN** the user requests a verification link for an email with no account
- **THEN** the response is the same as for an existing account and no email is sent

### Requirement: Forgot and reset password
The system SHALL reset a password only through an emailed link that expires after one hour.

#### Scenario: Non-revealing forgot-password response
- **WHEN** anyone submits the forgot-password form with any email
- **THEN** the screen shows the same message ("If an account exists, we sent a reset link") and the response time does not depend on whether the account exists

#### Scenario: Reset with a valid link
- **WHEN** the user opens a reset link within one hour and sets a new password
- **THEN** the password is updated, the link cannot be used again, and the user can sign in with the new password

#### Scenario: Expired reset link
- **WHEN** the user opens a reset link older than one hour
- **THEN** the reset screen shows that the link expired and offers "Forgot password" again

### Requirement: Sign in, session lifetime and sign out
The system SHALL start a server-side session on sign-in, keep it for 7 days, refresh it once a day while the user is active, and end it on sign-out.

#### Scenario: Successful sign-in
- **WHEN** a verified user signs in with the right password
- **THEN** an HTTP-only session cookie is set and the user is taken to the boards list

#### Scenario: Session refresh
- **WHEN** a signed-in user makes a request more than one day after the session was last refreshed
- **THEN** the session expiry moves to 7 days from that request

#### Scenario: Session expiry
- **WHEN** a session is more than 7 days old without a refresh
- **THEN** the user is treated as signed out and must sign in again

#### Scenario: Sign-out
- **WHEN** the user chooses "Sign out" in the sidebar user menu
- **THEN** the server session is deleted, the cookie is cleared, and the user sees the sign-in screen

### Requirement: Server-side identity on API routes
The system SHALL resolve the caller from the server session on every API route that acts for a user, and SHALL ignore identity sent by the client.

#### Scenario: Request without a session
- **WHEN** a request to a protected API route has no valid session
- **THEN** the route responds 401 with `{ error }` and performs no write

#### Scenario: Spoofed email header
- **WHEN** a signed-in user sends an `X-User-Info` or `X-Requested-By-Email` header, or an `email` or `requestedByEmail` body field, naming another person
- **THEN** the server ignores those values and acts as the session user

#### Scenario: Board permission from the database
- **WHEN** a session user who is not an admin of a board calls an admin-only board route
- **THEN** the route responds 403 based on the membership and admin lists in the database

### Requirement: Pusher presence requires a session and membership
The system SHALL authorize presence channels only for a signed-in member of that board.

#### Scenario: Presence auth without a session
- **WHEN** a client asks `/api/pusher/auth` for a presence channel without a session
- **THEN** the response is 401 and no subscription is granted

#### Scenario: Presence auth for another board
- **WHEN** a signed-in user asks for `presence-lean-coffee-<boardId>` of a board they do not belong to
- **THEN** the response is 403 and no subscription is granted

#### Scenario: Client event without a session
- **WHEN** a client posts to `/api/pusher/event` without a session
- **THEN** the response is 401 and nothing is published

### Requirement: Existing user linking keeps data
The system SHALL link a new auth account to the existing app user with the same email and keep that user's votes, board memberships and roles.

#### Scenario: Linking an existing user
- **WHEN** an auth account is verified for an email that matches an existing app `User`
- **THEN** the session user resolves to that app `User`, and its votes, board memberships, admin roles and history are unchanged

#### Scenario: No app user yet
- **WHEN** a verified auth account has no matching app `User`
- **THEN** an app `User` is created with the same email and name, and no board membership is granted

#### Scenario: Duplicate app users
- **WHEN** the migration finds two app users with the same lowercased email
- **THEN** the migration stops without writing and reports the duplicates

### Requirement: Migration dry run and guard
The system SHALL run `scripts/migrate-auth.ts` only with the `APP_ENV` and `--confirm=<dbName>` guard, and SHALL support a `--dry-run` mode that writes nothing.

#### Scenario: Dry run
- **WHEN** an operator runs the migration with `--dry-run`
- **THEN** the script reports the indexes it would create, the accounts it would link, and any duplicates, and writes nothing

#### Scenario: Missing confirmation
- **WHEN** the migration runs without `--confirm` equal to `MONGODB_DB_NAME`
- **THEN** the script stops before any write

#### Scenario: Staging or production run
- **WHEN** an operator prepares a run against the staging or production database
- **THEN** the run happens only after the user has explicitly confirmed the target

### Requirement: Email provider chosen by configuration
The system SHALL send auth emails through one `sendEmail()` interface whose provider is selected by `EMAIL_PROVIDER`.

#### Scenario: Console provider in develop
- **WHEN** `EMAIL_PROVIDER` is `console` and `APP_ENV` is `develop`
- **THEN** the verification and reset links are written to the server log and no mail is sent

#### Scenario: Console provider outside develop
- **WHEN** `EMAIL_PROVIDER` is `console` and `APP_ENV` is `staging` or `production`
- **THEN** the app logs a configuration error, sends nothing, and sign-up reports that email is unavailable

#### Scenario: SMTP provider
- **WHEN** `EMAIL_PROVIDER` is `smtp` and the `SMTP_*` and `EMAIL_FROM` variables are set
- **THEN** auth emails are sent through the SMTP server with nodemailer

#### Scenario: Resend provider
- **WHEN** `EMAIL_PROVIDER` is `resend` and `RESEND_API_KEY` and `EMAIL_FROM` are set
- **THEN** auth emails are sent through the Resend HTTP API with `fetch`, without an SDK

#### Scenario: Switching provider
- **WHEN** an operator changes `EMAIL_PROVIDER` from `smtp` to `resend` and sets `RESEND_API_KEY`
- **THEN** auth emails are sent through Resend without any code change

#### Scenario: Missing provider settings
- **WHEN** the selected provider is missing a required variable
- **THEN** the app logs a clear configuration error and does not send mail, and sign-up reports that email is unavailable
