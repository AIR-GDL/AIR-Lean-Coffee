# Environments and Databases

This runbook covers the three runtime environments of Lean Coffee, the database each one uses, how the staging and develop databases are built, how Pusher and Vercel are configured for each environment, and how to verify and roll back. The design and requirements live in `openspec/changes/multi-environment-databases/`.

Production data is never copied into and never migrated by this runbook. The `lean-coffee` database is only read by the develop copy.

## Environment model

Every runtime sets `APP_ENV`, and `MONGODB_DB_NAME` must be the database that `APP_ENV` maps to. The mapping lives in `src/lib/environment.ts`.

| `APP_ENV` | `MONGODB_DB_NAME` | Used by | Pusher app | Data |
| --- | --- | --- | --- | --- |
| `develop` | `lean-coffee-develop` | Local `.env.local` | develop | Copy of `lean-coffee` |
| `staging` | `lean-coffee-staging` | Vercel Preview | staging | Copy of `air-lean-coffee`, migrated to the v3 schema |
| `production` | `lean-coffee` | Vercel Production | production (existing app) | Live data |

Rules that apply to every environment:

1. `APP_ENV` is required. The app and the migration and rollback scripts refuse to start without it, and refuse when it does not match `MONGODB_DB_NAME`. Existing `.env.local` files and every Vercel environment must set it before the build that contains the guard is deployed.
2. `APP_ENV` values are case-sensitive: `develop`, `staging`, `production`. `Production`, `prod`, and `dev` are rejected.
3. `air-lean-coffee` is the legacy database. It is a read-only copy source and is never an application target. Setting `MONGODB_DB_NAME=air-lean-coffee` fails for every `APP_ENV`.
4. Variables exported in the shell or passed inline take precedence over `.env.local`. The guard checks the effective values.

## Environment variable matrix

| Variable | Local `.env.local` | Vercel Preview | Vercel Production |
| --- | --- | --- | --- |
| `APP_ENV` | `develop` | `staging` | `production` |
| `MONGODB_URI` | Connection string for the develop user | Connection string for the staging user | Connection string for the production user |
| `MONGODB_DB_NAME` | `lean-coffee-develop` | `lean-coffee-staging` | `lean-coffee` (set explicitly, never left unset) |
| `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | Develop Pusher app | Staging Pusher app | Production Pusher app |
| `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` | Develop Pusher app | Staging Pusher app | Production Pusher app |

The six Pusher variables change together for each environment. Store the values in the operator's secret manager, not in the repository. Only the Production and Preview scopes are configured in Vercel for this change. Local runs read `.env.local`.

The Vercel scope rules are:

1. Production sets `APP_ENV=production` and `MONGODB_DB_NAME=lean-coffee`, pinned explicitly, with the production Pusher app.
2. Preview sets `APP_ENV=staging` and `MONGODB_DB_NAME=lean-coffee-staging`, with the staging Pusher app. Every Preview deployment, including every pull request, shares the staging database.
3. `NEXT_PUBLIC_` values are inlined at build time. Redeploy after changing them.

Use one database user per environment in `MONGODB_URI`, with `readWrite` on its own database only. The runtime users never receive access to `air-lean-coffee` or to another environment's database.

## Authentication and email

Users sign in with an email and a password (Better Auth). They verify their email before the first sign-in, and reset the password by email. The server reads the signed-in user from a session cookie. Identity is never taken from a header or a request body. Sign-up domain rules come from the admin settings, not from environment variables. See `openspec/changes/email-password-auth/`.

### New variables

| Variable | Purpose |
| --- | --- |
| `BETTER_AUTH_SECRET` | Signs sessions and tokens. Required in every environment. Generate it with `openssl rand -base64 32`. Each environment needs its own value, so a session from one environment cannot be used in another. Never commit it. |
| `BETTER_AUTH_URL` | Public origin of the deployment, used in email links. No trailing slash. |
| `EMAIL_PROVIDER` | `console`, `smtp` or `resend`. `console` writes the links to the server log and is allowed only when `APP_ENV=develop`. Any other value outside develop refuses to send and logs an error. |
| `EMAIL_FROM` | Sender address for `smtp` and `resend`, for example `Lean Coffee <no-reply@example.com>`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | SMTP server for `EMAIL_PROVIDER=smtp`. Port 465 uses TLS. Other ports use STARTTLS when the server offers it. |
| `RESEND_API_KEY` | API key for `EMAIL_PROVIDER=resend`. |

### Values per environment

| Variable | Local `.env.local` (develop) | Vercel Preview (staging) | Vercel Production |
| --- | --- | --- | --- |
| `BETTER_AUTH_SECRET` | Develop-only value | Staging-only value | Production-only value |
| `BETTER_AUTH_URL` | `http://localhost:3000` | The stable staging URL | The production URL |
| `EMAIL_PROVIDER` | `console` (or `smtp` to test real delivery) | `smtp` or `resend` | `smtp` or `resend` |
| `EMAIL_FROM`, SMTP or Resend variables | Only when testing a real provider | Required for the chosen provider | Required for the chosen provider |

Preview deployments share the staging database, so they share the staging `BETTER_AUTH_SECRET` and sender settings.

### Gmail app password (free SMTP for the internal MVP)

1. Use a dedicated Gmail account for sending, not a personal one.
2. Turn on 2-Step Verification for that account in the Google Account security settings.
3. Open the App passwords page, create a password named "Lean Coffee", and copy the 16-character value. Google shows it once.
4. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` to the Gmail address, `SMTP_PASSWORD` to the app password, and `EMAIL_FROM` to a sender with that address.
5. Gmail allows about 500 messages a day to regular accounts. Mail to a Microsoft 365 tenant can land in spam. Send a test to an `@improving.com` inbox and check the spam folder before rollout. If it fails, switch to Resend. Do not change the auth code.

### Resend setup

1. Create an API key in Resend and store it in the secret manager as `RESEND_API_KEY`.
2. Add a sending domain in Resend and create the DNS records it lists. Wait until Resend shows the domain as verified.
3. Set `EMAIL_FROM` to an address on that verified domain, and set `EMAIL_PROVIDER=resend`.

### Sign-up domains and existing users

- The global sign-up list (`signupAllowedDomains`) is set by an admin in the Settings panel, or with `--signup-domains=improving.com` in `migrate:auth`. An empty list lets anyone sign up. Matching is exact and case-insensitive.
- Each board can also limit who may join (`allowedEmailDomains`), set by its board admins.
- Everyone is signed out when the release is deployed. Existing users sign up once with the same email address. The account links to their existing app user, so their votes, boards and roles stay.

### Rollout order

1. **develop.** Set `EMAIL_PROVIDER=console`. Run `bun run migrate:auth --dry-run`, then `bun run migrate:auth --confirm=lean-coffee-develop`. Add `--signup-domains=improving.com` to set the sign-up list. Sign up with a test address and check the verification link in the server log.
2. **staging (Vercel Preview).** Only after the user explicitly confirms the target. Set the Preview variables above with `EMAIL_PROVIDER=smtp` or `resend`. Run `migrate:auth --dry-run` against the staging database first, then `--confirm=lean-coffee-staging`. Test delivery to an `@improving.com` inbox and run the two-user check.
3. **production (Vercel Production).** Only after the user explicitly confirms the target. Set the Production variables first, with `EMAIL_PROVIDER` set to `smtp` or `resend`. Run `migrate:auth --dry-run`, then `--confirm=lean-coffee` only after that confirmation. Deploy, then tell users that they must sign up once with their email address.

The migration never deletes documents. It stops without writing when two app users share a lowercased email. Resolve those by hand first.

## Prerequisites

1. Install the MongoDB tools on the operator machine:

   ```bash
   brew tap mongodb/brew
   brew trust --formula mongodb/brew/mongodb-database-tools
   brew install mongodb-database-tools
   mongodump --version
   mongorestore --version
   mongorestore --help | grep -E "config|nsFrom|nsTo"
   ```

   The `mongodb-database-tools` formula is not in Homebrew core. Recent Homebrew versions also refuse formulas from an untrusted tap, so trust only this formula (not the whole tap) after tapping. If you prefer not to use Homebrew, download the tools from the MongoDB Database Tools download page.

   The help output of `mongorestore` must list `--config`, `--nsFrom`, and `--nsTo`. The copy script refuses to run otherwise, and it does not fall back to `--uri`.

2. Confirm that `bun` is on the PATH. The copy script uses it for counts.
3. Create the three Pusher Channels apps and the Atlas users described in the sections below.

## Copy script reference

The copy script takes a source, a target, and an optional `--dry-run` flag:

```bash
bash scripts/copy-database.sh <source-db> <target-db> [--dry-run] [--allow-production] [--replace]
```

| Item | Behavior |
| --- | --- |
| Sources | `lean-coffee`, `air-lean-coffee` (read only) |
| Targets | `lean-coffee-develop`, `lean-coffee-staging`. `lean-coffee` (production) only from `air-lean-coffee`, and only with `--allow-production`. `air-lean-coffee` is never a target. |
| Connection string | Read from `MONGODB_URI` in the environment. The script does not read `.env.local` and never accepts a connection string as an argument. |
| `--dry-run` | Prints the plan and source counts. Writes nothing and never prompts. For a production target it also reports the backup a real run would take. |
| `--replace` | develop and staging only. When the target holds documents, it is dumped to `./backups/<target>-<UTC timestamp>/` (the copy aborts if the dump fails). Then the source is dumped and every target collection is dropped one at a time, and the source is restored. `--dry-run` lists the collections that would be dropped and says whether a backup would happen. |
| Replace clears every target collection | A replace (and every production copy) drops all target collections after the backup and before the restore, including collections the source does not have, such as a stale `boards` from an earlier migration. Drops run one collection at a time, because the copy user has `readWrite`, which allows dropping a collection but not the database. A failed drop aborts the run and prints the backup path. |
| Non-empty develop or staging target | Refused with exit code 1 unless `--replace` is passed. Nothing is restored. The refusal names `--replace`. A develop or staging target whose collections hold no documents is accepted without `--replace`: its empty collections are dropped, with no backup. |
| Count check | Every source collection must exist in the target with the same document count, and the target must hold no collection the source lacks. Either failure exits with code 1 and prints the difference. The backup path is printed again on failure. |
| Non-empty production target | Backed up first, then every collection is dropped and the source restored. See the cutover section. |
| Production confirmation | The operator types `lean-coffee` at an interactive prompt. A piped or non-interactive run is refused. |
| Backup | `./backups/lean-coffee-<UTC timestamp>/`, created by `mongodump` before the restore. The path is printed. The copy aborts if the backup fails. The folder is git-ignored and holds real data: delete it by hand when it is no longer needed. |
| Exit codes | 0 success, 1 refused or failed, 2 usage error |

Load `MONGODB_URI` into the shell from your secret manager before you run the script. Do not type the connection string into a command, and do not save it in a file inside the repository.

If a dump or restore fails, or the run is interrupted, the script keeps the dump directory and prints its path. The dump holds real user names and emails. Delete the printed directory by hand when it is no longer needed (see Cleanup). The credential file is removed on every exit path.

## Build order

The two builds are independent. Build staging first if the Preview deployment needs it.

### Staging build (from the legacy database)

Staging is a copy of `air-lean-coffee` that is migrated to the v3 schema. The legacy database is only read, and the migration runs against the copy only.

1. Create a temporary copy user in Atlas with `read` on `air-lean-coffee` and `readWrite` on `lean-coffee-staging`. Record the document count per collection in `air-lean-coffee` before the copy.
2. Load that user's connection string into `MONGODB_URI` in the shell.
3. Dry run:

   ```bash
   bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --dry-run
   ```

   Expected: the plan and source counts are printed, exit code 0, and the target is still empty.

4. Real copy:

   ```bash
   bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging
   ```

   Expected: `Copy complete: air-lean-coffee -> lean-coffee-staging. Per-collection counts match.`, exit code 0.

5. Compare the `air-lean-coffee` counts with the counts recorded in step 1. They must be unchanged.
6. Load the staging runtime user's connection string into `MONGODB_URI`. That user has `readWrite` on `lean-coffee-staging` only. Then run the migration:

   ```bash
   APP_ENV=staging MONGODB_DB_NAME=lean-coffee-staging bun run scripts/migrate-boards.ts --confirm=lean-coffee-staging
   ```

   Expected: the first run creates the default board.

7. Run the same migration command again. Expected: the script reports that the default board already exists and writes nothing.
8. Confirm again that the `air-lean-coffee` counts are unchanged.
9. Delete the temporary copy user (see Atlas users).

Before the migration runs, review the hardcoded admin email list at the top of `scripts/migrate-boards.ts`. The migration adds those users as admins and members of the migrated default board. This is a known, pre-existing item, so confirm the list is correct for staging before you run step 6.

### Develop build (from production)

Develop is a full copy of `lean-coffee`. It already has the v3 schema, so no migration is needed.

1. Create a temporary copy user in Atlas with `read` on `lean-coffee` and `readWrite` on `lean-coffee-develop`. Record the document count per collection in `lean-coffee` before the copy.
2. Load that user's connection string into `MONGODB_URI` in the shell.
3. Dry run:

   ```bash
   bash scripts/copy-database.sh lean-coffee lean-coffee-develop --dry-run
   ```

4. Real copy:

   ```bash
   bash scripts/copy-database.sh lean-coffee lean-coffee-develop
   ```

   Expected: `Copy complete: lean-coffee -> lean-coffee-develop. Per-collection counts match.`, exit code 0.

5. Compare the `lean-coffee` counts with the counts recorded in step 1. They must be unchanged.
6. Delete the temporary copy user.

The develop copy contains real user names and emails. Limit who can open the develop database, and do not share the develop connection string with anyone outside the team.

## Atlas users

| User | Database roles | Used by | Lifetime |
| --- | --- | --- | --- |
| Production runtime | `readWrite` on `lean-coffee` | Vercel Production | Permanent |
| Develop runtime | `readWrite` on `lean-coffee-develop` | `.env.local` | Permanent |
| Staging runtime | `readWrite` on `lean-coffee-staging` | Vercel Preview, staging migration | Permanent |
| Copy user (per run) | `read` on the source, `readWrite` on the target | `copy-database.sh` | Delete after the run |

Each user's roles list one database. Atlas cannot rename a database, which is why the copy script uses namespace rename on restore.

## Pusher setup

Create three Pusher Channels apps: develop, staging, and production. Reuse the existing app for production. Each app provides its own six variables.

The apps are separate because copied boards keep their ObjectIds. A channel named `lean-coffee-<boardId>` would then be identical in develop and production, and a develop event could reach production clients. Separate apps keep the channels apart without any code change.

After the apps exist, check the Pusher dashboard. It must list three apps, and the six variables for each must be stored in the secret manager.

## Vercel setup

1. Set the Production scope variables and the Preview scope variables from the matrix above, including `APP_ENV` and the pinned `MONGODB_DB_NAME=lean-coffee` for Production.
2. Set these variables before you deploy the build that contains the guard. A build without `APP_ENV` fails at startup.
3. Deploy. Redeploy after any `NEXT_PUBLIC_` Pusher value changes, because they are inlined at build time.
4. Check that the Preview and Production deployments start. Check the Vercel UI for the expected values in each scope, and confirm the Pusher values differ between Preview and Production.

## Local setup

Set these values in `.env.local`, using the develop user's connection string and the develop Pusher app:

```bash
APP_ENV=develop
MONGODB_DB_NAME=lean-coffee-develop
```

Change `.env.local` only after the develop copy passes. Until then, the local app refuses to start with a guard error, which is expected. Then start the dev server:

```bash
bun run dev
```

The dev server must start without a guard error, and the board list must load from the develop database. Stop the dev server when the check is done.

## Rollback

Rollback is done by dropping a copy database. It is safe because neither copy is a source of truth.

1. Confirm the database name before you drop anything. It must be exactly `lean-coffee-develop` or `lean-coffee-staging`.
2. Drop that database with the Atlas UI (open the database's actions menu in Data Explorer and choose Drop Database), or with mongosh connected with the copy or runtime user, using `use <name>` and then `db.dropDatabase()`.
3. Never drop `lean-coffee` or `air-lean-coffee`. Never run a drop while the selected database is one of those two.
4. To redo a copy, run the copy script again. It succeeds only when the target is empty, which the drop makes true.

To undo only the board migration on a copy, run the rollback script against the same copy. It requires the same flag and the same environment, and it keeps its `y/N` prompt:

```bash
APP_ENV=staging MONGODB_DB_NAME=lean-coffee-staging bun run scripts/rollback-boards.ts --confirm=lean-coffee-staging
```

The rollback script works only on the database named by `MONGODB_DB_NAME`. Run it only against a copy.

To roll back the code, revert the release commit. Remove `APP_ENV` from Vercel only if the reverted code no longer reads it.

## Cleanup of dump directories

The copy script deletes its dump directory after a successful copy. After a failed or interrupted copy, it keeps the directory and prints a line that starts with `Dump kept at`. Delete the directory it printed, and only that directory, once you no longer need it:

```bash
rm -rf "<path printed by the script>"
```

The credential file lives in a separate private directory, and the script removes it on every exit path, so the dump directory is the only artifact to clean up.

## Two-tab verification checklist

Use this checklist after each deployment or copy. It uses the `lc-browser-verify` skill, which covers the browser tools and the two-user method. Use test accounts with test email addresses that belong to nobody real, even though the develop and staging data contains real users.

1. Open the same board in tab A and tab B of one environment (local develop, or the Preview URL for staging). Sign in as different test users in each tab.
2. In tab A, create a topic with a unique test title, for example `verify-<environment>-<date>`.
3. In tab B, without reloading, take a snapshot and confirm the topic appears.
4. Run `list_console_messages` in both tabs and check for Pusher errors.
5. Open the other environment's board in a third tab and keep it open. Create a topic in the first environment. The topic must not appear in the other environment's tab.
6. In the Pusher dashboard, open the Debug Console for the environment's app. The test event must appear there, and it must not appear in the other environment's app.
7. Close the test pages with `close_page`. Stop the dev server if you started it.

If tab B does not update, check the channel names before you debug the UI. The code uses more than one channel naming pattern (see `CLAUDE.md`, Real-time section).

## Troubleshooting guard errors

The app and the scripts print the error and exit with a non-zero status. The app throws at import time. The guard messages never include the connection string.

| Message starts with | Cause | Fix |
| --- | --- | --- |
| `APP_ENV is not set.` | `APP_ENV` is missing or empty | Add `APP_ENV` to `.env.local`, or to the Vercel scope, then redeploy |
| `APP_ENV has an unknown value.` | Value is not `develop`, `staging`, or `production` | Correct the value. It is case-sensitive. |
| `MONGODB_DB_NAME is not set.` | `MONGODB_DB_NAME` is missing or empty | Set it to the database for `APP_ENV` |
| `MONGODB_DB_NAME must not be air-lean-coffee.` | The legacy database is configured | Set `MONGODB_DB_NAME` to the database for `APP_ENV` |
| `MONGODB_DB_NAME does not match APP_ENV=...` | The two values disagree | Set `MONGODB_DB_NAME` to the expected name in the message |
| `ERROR: This script writes to "<db>". Re-run with --confirm=<db>.` | The `--confirm` flag is missing or does not match | Add `--confirm=<db>` with the database named in the message |
| `ERROR: MONGODB_URI is not set.` (migration scripts) | Neither the shell nor `.env.local` provides `MONGODB_URI` | Export it in the shell, or add it to `.env.local` |

The migration scripts (`migrate-boards`, `rollback-boards`, `migrate-auth`) print the database target before the guard runs. The target lists the database name, `APP_ENV`, and the URI host, each with its origin (`shell` or `.env.local`). The URI is never printed.

Precedence: a variable exported in the shell always wins. `.env.local` only fills variables that are missing or empty, and a missing `.env.local` is allowed when the variables come from the shell.

If the guard reports a value that you did not set in `.env.local`, check the shell for an exported `APP_ENV` or `MONGODB_DB_NAME` from an earlier session. The target printout shows `(from shell)` for those. Run `unset APP_ENV MONGODB_DB_NAME` and try again, or open a new shell.

Copy script refusals print `refused:` on stderr and exit with code 1. Usage errors exit with code 2.

| Refusal | Cause |
| --- | --- |
| `refused: 'lean-coffee' is a protected database...` or `refused: 'air-lean-coffee' is a protected database...` | The target is a protected database |
| `refused: target must be lean-coffee-develop, lean-coffee-staging or lean-coffee (with --allow-production), got '...'` | The target is not an allowed copy target |
| `refused: 'lean-coffee' is the production database. Pass --allow-production...` | The production target was named without `--allow-production` |
| `refused: the production target only accepts 'air-lean-coffee' as the source...` | Production was targeted from `lean-coffee` |
| `refused: production copy needs an interactive terminal...` | A production run had no terminal for the typed confirmation |
| `refused: confirmation did not match 'lean-coffee'...` | The typed confirmation was not exactly `lean-coffee` |
| `refused: source must be lean-coffee or air-lean-coffee, got '...'` | The source is not an allowed source |
| `refused: source and target are the same database.` | Source equals target |
| `refused: MONGODB_URI is not set in the environment.` | Export `MONGODB_URI` in the shell from the secret manager |
| `refused: '<tool>' was not found on PATH...` | Install with `brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools`, or install `bun` |
| `refused: mongodump does not accept --config...` or `refused: mongorestore does not accept --config...` | The installed tools are too old. Upgrade `mongodb-database-tools`. |
| `refused: target '...' already contains documents...` | The develop or staging target is not empty. Nothing was changed. Re-run with `--replace` to back it up and replace it. |
| `error: ... failed with exit code ...` | A dump or restore failed. The redacted tool output follows, and the dump directory is kept. |
| `error: per-collection counts differ...` or `error: ... does not match ... after the restore` | The restored counts do not match the source, or the target holds a collection the source does not have. The dump directory is kept. Do not use the target until the cause is found. |
| `error: dropping collections in ... failed` | A collection could not be dropped. Nothing was restored. The backup path is printed. The target may be partly dropped: restore it from the backup or run the copy again. |

## Release 5.0.0 cutover

Release 5.0.0 moves production from `air-lean-coffee` to `lean-coffee`. It reads the database name from `MONGODB_DB_NAME`, guarded by `APP_ENV`. Version 2.0.1 in production still reads `air-lean-coffee`, so the production `MONGODB_URI` changes only at step D6, after the migrations have run on `lean-coffee`.

Placeholders in this section are not values. Copy each connection string from the secret manager into the shell with `export MONGODB_URI=...`, and never paste it into a file, a ticket, or the chat. Replace `<...>` placeholders with your own values.

### A. Atlas users

1. Create `lean-coffee-production-app`: `readWrite` on `lean-coffee` only. This is the Production runtime user for 5.0.0.
2. Create `copy-production-tmp`: `read` on `air-lean-coffee` and `readWrite` on `lean-coffee`. It is used only for the production copy and is deleted afterwards.
3. Stop using the `atlasAdmin` user in the app. Every runtime and copy user lists one database.
4. Save the current Production `MONGODB_URI` (the 2.0.1 `air-lean-coffee` user) in the secret manager before step D6. It is needed for rollback (step E).

### B. Vercel Preview variables

Set these in the Preview scope only. Do not change Production yet.

| Variable | Preview value |
| --- | --- |
| `MONGODB_URI` | The `lean-coffee-staging-app` connection string |
| `APP_ENV` | `staging` |
| `MONGODB_DB_NAME` | `lean-coffee-staging` |
| `BETTER_AUTH_SECRET` | New value, generated with `openssl rand -base64 32`, used by staging only |
| `BETTER_AUTH_URL` | The stable branch URL of the Preview deployment, no trailing slash |
| `EMAIL_PROVIDER` | `smtp` |
| `EMAIL_FROM` | `<sender address>` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | `<SMTP settings from the secret manager>` |

Also set the staging Pusher variables, as described in "Pusher setup". Redeploy the Preview after the variables change.

### C. Staging rehearsal

Run these in a terminal at the repository root. Each `export` line takes its value from the secret manager.

1. Copy, using the copy user:

   ```bash
   export MONGODB_URI=<copy-staging-tmp connection string>
   bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --replace --dry-run
   bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --replace
   ```

   Run the dry run first. It reports whether a backup and replace would happen. `--replace` is needed because `lean-coffee-staging` already holds data from an earlier copy. A real run dumps the current staging database to `./backups/lean-coffee-staging-<UTC timestamp>/` (the copy aborts if that fails), dumps `air-lean-coffee`, drops every staging collection (including a stale `boards` collection, which would otherwise survive and block the board migration), then restores `air-lean-coffee`. The run fails unless every source collection matches by count and staging holds no other collection. Without `--replace` the script refuses a non-empty staging target.

2. Migrate boards, using the staging runtime user:

   ```bash
   export MONGODB_URI=<lean-coffee-staging-app connection string>
   export APP_ENV=staging
   export MONGODB_DB_NAME=lean-coffee-staging
   bun run migrate:boards --confirm=lean-coffee-staging
   ```

3. Migrate auth:

   ```bash
   bun run migrate:auth --dry-run
   bun run migrate:auth --confirm=lean-coffee-staging --signup-domains=improving.com
   ```

4. Redeploy the Preview, then check it:
   - Sign up with a test address. The verification email arrives at an `@improving.com` inbox (check spam).
   - The board list shows the `default` board, and its topics and settings are visible.
   - An existing admin keeps the admin role after signing in again.

5. Remove the copy user's shell variable with `unset MONGODB_URI`.

### D. Production cutover (quiet window)

1. Announce the window in the team channel. Ask users to stop editing boards. Writes made to `air-lean-coffee` after the copy are not in `lean-coffee`.
2. Dry run of the production copy, with the copy user:

   ```bash
   export MONGODB_URI=<copy-production-tmp connection string>
   bash scripts/copy-database.sh air-lean-coffee lean-coffee --dry-run --allow-production
   ```

   Check the counts against the counts of `air-lean-coffee`. The dry run reports whether a backup would be taken.
3. Real copy:

   ```bash
   bash scripts/copy-database.sh air-lean-coffee lean-coffee --allow-production
   ```

   Type `lean-coffee` at the prompt. The script dumps the current `lean-coffee` to `./backups/lean-coffee-<UTC timestamp>/` first and prints that path. Record the path. Before the restore, every `lean-coffee` collection is dropped, so collections the source does not have (for example `boards`, `session`) cannot survive. The restore replaces `lean-coffee`, so the backup is the only copy of the previous production data. The script aborts before the drop if the backup fails, and aborts before the restore if a drop fails.
4. Migrate boards on `lean-coffee`, with the production runtime user:

   ```bash
   export MONGODB_URI=<lean-coffee-production-app connection string>
   export APP_ENV=production
   export MONGODB_DB_NAME=lean-coffee
   bun run migrate:boards --confirm=lean-coffee
   ```

5. Migrate auth:

   ```bash
   bun run migrate:auth --dry-run
   bun run migrate:auth --confirm=lean-coffee --signup-domains=improving.com
   ```

6. Set the Production scope in Vercel: `MONGODB_URI` to the `lean-coffee-production-app` connection string, `APP_ENV=production`, `MONGODB_DB_NAME=lean-coffee`, the new `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the production URL), and the `EMAIL_*` and SMTP values. Do this now, not before, because 2.0.1 needs `air-lean-coffee`.
7. Merge the release PR. Wait for the Production deployment to finish.
8. Check production: the board list loads, a board's topics are visible, an admin keeps the admin role, and a test sign-up gets its verification email. Then open Settings, Appearance, and pick Coffee.
9. Delete the `copy-staging-tmp` and `copy-production-tmp` users in Atlas. Delete the `backups/` folder only after the production check passes and the backup is no longer needed. Keep it until then.

### E. Rollback

Rollback needs no data restore, because `air-lean-coffee` is never written by 5.0.0.

1. In Vercel, open Deployments and promote the previous 2.0.1 deployment.
2. In the Production scope, restore the saved `MONGODB_URI` for `air-lean-coffee` from step A4. Redeploy.
3. Data entered in production during 5.0.0 exists only in `lean-coffee`. Decide with the team whether to re-enter it in 2.0.1.

### Board migration on re-run and on a fresh copy

`migrate-boards` creates one board with the slug `default` and migrates the topics, settings, and users that do not have a board yet.

- **Board `default` already exists:** the script prints that it is skipping, writes nothing, and exits successfully. Running it again on a migrated copy is safe.
- **Fresh copy with no `default` board:** the script looks up `carlos.diaz@improving.com` and `raul.delgado@improving.com`. If either user is missing, it exits with code 1 before it writes anything. Otherwise it creates the board and updates the documents that lack a board reference.
- **Partial earlier run:** the `default` check stops a second run before any write, so a run that stopped halfway is not finished by running again. Do not delete only the board and run again: topics already updated still point at the old board id. Instead, run the rollback on the same database with the same `APP_ENV` and `MONGODB_DB_NAME`, then run `migrate:boards` again. Staging and develop can also be dropped and copied again. For production, stop and ask the team before any change, and keep the backup from step D3.
