# Design

## Context

See proposal.md - Why for motivation. Requirements are in specs/environment-configuration/spec.md and specs/database-operations/spec.md.

Current state, as read from the code:

- `src/lib/mongodb.ts` reads `MONGODB_URI` and `MONGODB_DB_NAME` at import, throws if either is missing, and connects lazily in `connectDB()` with `dbName: MONGODB_DB_NAME`. Nothing checks which database the name refers to.
- `scripts/migrate-boards.ts` and `scripts/rollback-boards.ts` each contain their own copy of `loadEnv()`. It reads `.env.local` from disk, fills only variables that are not already set in `process.env`, and exits the process if the file is missing. Both scripts then check the two variables and call `process.exit(1)`. They duplicate this loader and do not share code with the app.
- The migration script has no confirmation step and its only safety check is that it skips when the `default` board already exists. The rollback script has a `y/N` prompt.
- `next.config.ts` keeps Mongoose in `serverExternalPackages`. Scripts run under Bun with `bun run scripts/<name>.ts` and import `mongodb` directly.
- `openspec/specs/` contains no capabilities, so both capabilities in this change are new.

Constraints: the app is Next.js 16 with Turbopack, so the shared mapping module must have no Node or Next imports. The team has no test runner, so verification is manual and scripted through `bun -e` checks that do not connect to a database.

## Goals / Non-Goals

**Goals:**

- The app and the scripts refuse to run against a database that does not match `APP_ENV`, before any connection is made.
- Develop and staging databases exist as separate copies, and the legacy `air-lean-coffee` database is never written.
- Copy and migration steps write only to an empty, intended target, and require explicit confirmation.
- Real-time events from develop and staging cannot reach production users.

**Non-Goals:**

- Anonymizing or masking copied user data. The copies contain real user names and emails, which is accepted as a known risk (see Risks).
- Adding package.json scripts or changing the release version and CHANGELOG. The copy script is run with `bash scripts/copy-database.sh`.
- Consolidating the duplicated `loadEnv()` into a shared module. The guard uses the same values that `loadEnv()` and Next.js produce, so the duplication does not affect correctness. Consolidation is a follow-up.
- Changing Pusher channel naming in the app. Separate Pusher apps isolate environments without code changes.
- Removing the hardcoded admin emails in `scripts/migrate-boards.ts`. This is pre-existing and is recorded as a follow-up.

## Decisions

### D1. One shared mapping module: `src/lib/environment.ts`

The module exports the three accepted environment names, a type for them, the expected database name for each, and a validation function. The validation function takes the raw `APP_ENV` and `MONGODB_DB_NAME` values and throws a descriptive error for a missing or unknown `APP_ENV`, a missing database name, or a mismatch. The error names the variable and the expected database name, and never includes the connection string.

The module has no imports, so Turbopack bundles it for the app and Bun runs it unchanged from the scripts. The scripts import it with a relative path (`../src/lib/environment`).

Alternatives considered:

- Duplicate the mapping in each script. Rejected because the four files would drift, and a mapping change would need four edits.
- Put the mapping in `.env` only and check it in one place. Rejected because it still needs code to enforce the rule.

### D2. Guard placement and failure mode

`src/lib/mongodb.ts` calls the validation function at module load, after its existing presence checks for `MONGODB_URI` and `MONGODB_DB_NAME`. It throws, which matches the current pattern in that file. No connection is attempted at import, because `connectDB()` is only called later by routes. Each script calls the same function immediately after `loadEnv()` and before it creates a `MongoClient`. A failure prints the error message and exits with status 1.

Because `loadEnv()` does not override variables that are already exported in the shell, an exported `APP_ENV` or `MONGODB_DB_NAME` takes precedence over `.env.local`. The guard checks the effective values, so this is the behavior we want: what the guard sees is what the client will use.

### D3. Confirmation: flag for migrate and rollback, prompt kept for rollback

Both scripts require `--confirm=<dbName>` with a value equal to `MONGODB_DB_NAME`. The flag is non-interactive, so a runbook command can be copied exactly and a script can be run safely from another shell. When `APP_ENV=production`, the flag must equal `lean-coffee`. The rollback script keeps its `y/N` prompt because it is destructive, so it requires both the flag and an answer.

Alternative considered: prompt only. Rejected because a prompt cannot be checked in a runbook or by a reviewer, and it does not prevent a wrong-database run when input is piped.

### D4. Copy mechanism: `scripts/copy-database.sh` with `mongodump` and `mongorestore`

The script uses `mongodump` to read the source database into a temporary directory, then `mongorestore` with `--nsFrom="<source>.*"` and `--nsTo="<target>.*"` to write it under the target name. Atlas cannot rename a database, so this namespace rename is the only way to produce `lean-coffee-develop` and `lean-coffee-staging` without changing the source.

Order of checks, chosen so refusals happen before any network call or tool call:

1. Parse arguments. Require exactly a source and a target, and an optional `--dry-run`.
2. Refuse a target that is not `lean-coffee-develop` or `lean-coffee-staging`. This covers `lean-coffee` and `air-lean-coffee`.
3. Refuse a source that is not `lean-coffee` or `air-lean-coffee`, and refuse source equal to target.
4. Check that `mongodump`, `mongorestore`, and `bun` are on the PATH.
5. Require `MONGODB_URI` in the environment.
6. Count documents per collection in the source and check that the target is empty, using a short `bun -e` call that imports the `mongodb` driver from the project. The call reads `MONGODB_URI` from the environment, prints only database names and counts, and connects read-only to both names.
7. For `--dry-run`, print the plan and stop.
8. Dump, restore, and compare target counts with source counts.

The script uses `bash` syntax compatible with macOS system bash 3.2 (no associative arrays, no `mapfile`). Bash `trap` handles `EXIT`, `INT`, and `TERM`, so the temporary directory and credential file are removed on every exit path.

Alternatives considered, briefly:

- A custom mongosh or driver script that copies documents one by one. Rejected because it would have to recreate indexes and collection options by hand, which `mongodump` and `mongorestore` already do.
- Atlas live migration or cluster-to-cluster sync. Rejected because it moves whole clusters, not one database, so it cannot produce a single renamed target inside a shared cluster.
- Piping `mongodump` directly into `mongorestore`. Rejected because a failed restore would leave partial state with no saved dump to retry from, so the dump directory is kept until verification passes.

### D5. Credential handling

The connection string is read from `MONGODB_URI` in the environment only. The script never accepts it as an argument, never echoes it, and never puts it on a command line, because command-line arguments are visible to other local users through `ps`.

To pass the URI to `mongodump` and `mongorestore`, the script writes a YAML config file that contains only the `uri` key. The file is created inside a directory made with `mktemp -d` under `umask 077`, then set to mode 0600, and removed by the `EXIT` trap. The residual risk is that the file exists on disk for the length of the run, on a machine the operator controls. This is accepted over the `ps` exposure of `--uri`.

If the installed `mongodb-database-tools` version does not accept `--config`, the script refuses to run and says so. It does not fall back to `--uri`. The flag is confirmed during the first dry run (see tasks).

### D6. Separate Pusher Channels app per environment

Copied boards keep the same ObjectIds, so channels named `lean-coffee-<boardId>` in develop would be identical to those in production. One Pusher app per environment (develop, staging, production) keeps channels separate. The app code is unchanged. Six variables change together per environment: `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `NEXT_PUBLIC_PUSHER_KEY`, and `NEXT_PUBLIC_PUSHER_CLUSTER`. The `NEXT_PUBLIC_` values are inlined at build time, so Vercel needs a redeploy after they change.

Alternative considered: one Pusher app with environment-prefixed channel names. Rejected because it needs a change to every channel name in the app and to the duplicated constants, and a missed route would still deliver develop events to production clients.

### D7. Atlas users with least privilege

Each runtime environment has its own database user, with `readWrite` only on its own database. Production users never receive access to develop or staging. The copy and migration steps use separate, temporary operator users that have `read` on the source and `readWrite` on the target only, and are deleted after each run. This keeps the application credentials unable to reach the legacy database or another environment.

### D8. Staging is built from the legacy copy, then migrated

Order: copy `air-lean-coffee` to `lean-coffee-staging`, verify counts, then run `bun run migrate:boards` with `APP_ENV=staging`, `MONGODB_DB_NAME=lean-coffee-staging`, and `--confirm=lean-coffee-staging`. The migration's existing `default`-board check makes a second run a no-op. The legacy database is only read by the copy and is never passed to the migration.

Develop is built from `lean-coffee` with a full copy, which already has the v3 schema and needs no migration.

### D9. Vercel environment mapping

| Vercel scope | APP_ENV | MONGODB_DB_NAME | Pusher app |
| --- | --- | --- | --- |
| Production | production | lean-coffee (pinned explicitly) | production |
| Preview | staging | lean-coffee-staging | staging |
| Local `.env.local` | develop | lean-coffee-develop | develop |

Every Preview deployment, including every pull request, shares the staging database. Alternative considered: a dedicated Vercel custom environment per branch. Rejected for now because it adds plan-dependent configuration; it can be added later without code changes.

## Operator tasks

These are manual steps performed by the user. The agent does not run them and does not read the credentials they create.

1. Create three Pusher Channels apps: develop, staging, and production (reuse the existing app for production). Record the six variables for each.
2. Create per-environment Atlas database users with `readWrite` only on their own database: `lean-coffee`, `lean-coffee-develop`, and `lean-coffee-staging`.
3. Create temporary copy users with `read` on the source and `readWrite` on the target for each copy run, and delete them after the run.
4. Set Vercel environment variables for Production and Preview as in D9, including `APP_ENV` and `MONGODB_DB_NAME`. Set them before deploying the build that contains the guard, because a build without `APP_ENV` will fail to start.
5. Install the tools with `brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools`.
6. Run the staging copy, verify counts, and run the migration with the confirmation flag. The agent provides the commands in `docs/ENVIRONMENTS.md`.
7. Run the develop copy from `lean-coffee`, verify counts, and drop nothing in production.
8. Repoint local `.env.local` to `APP_ENV=develop` and `MONGODB_DB_NAME=lean-coffee-develop` only after step 7 passes. Until then, the local app will refuse to start, which is expected.
9. Redeploy Vercel after changing the `NEXT_PUBLIC_` Pusher values.

## Risks / Trade-offs

- [No automated tests] The app has no test runner, so the guard and the copy script are verified by scripted checks that do not connect to a database, plus a manual dry run. Mitigation: the verification list in tasks.md includes both refusal and acceptance checks for each guard path.
- [Real user data in develop and staging] Copies contain real user names and emails from production and from the legacy database. Mitigation: per-environment Atlas users, no production access for lower environments, and a documented rollback that drops copy databases. Anonymization is a follow-up and is not part of this change.
- [Vercel misconfiguration] Without `APP_ENV`, every new build fails at startup. Mitigation: set variables before deploying (operator task 4), and check the Preview and Production deployments after the first deploy.
- [Wrong Pusher app for an environment] The code cannot detect a Pusher app that belongs to another environment. Mitigation: the runbook's verification checklist requires confirming the Pusher app in the browser with two tabs.
- [Copy tool flag support] `--config` must be supported by the installed tools. Mitigation: the script refuses rather than falling back to `--uri`, and the first dry run confirms it.
- [Temporary credential file] The config file exists on disk during the run. Mitigation: mode 0600, a private directory, and removal on every exit path (D5).
- [Duplicated loader] The two scripts still duplicate `loadEnv()`. Mitigation: the guard is shared, so the rule is the same in both; consolidation is a follow-up.
- [Rollback] Dropping `lean-coffee-develop` or `lean-coffee-staging` is the rollback for a bad copy and is safe because neither is a source of truth. The scripts never drop `lean-coffee` or `air-lean-coffee`. The rollback script's `rollback:boards` only reverts board data in the database named by `MONGODB_DB_NAME`, so it must be run only against a copy.

## Migration Plan

1. Implement the code changes and run the verification checks in tasks.md. The change is not deployed yet.
2. Operator prerequisites (Pusher apps, Atlas users, tools) can start in parallel with step 1.
3. Operator builds `lean-coffee-staging` (copy, verify, migrate) and `lean-coffee-develop` (copy, verify) using the new scripts.
4. Operator sets Vercel variables for Production and Preview, including the pinned `MONGODB_DB_NAME=lean-coffee` for Production.
5. Merge and deploy. Verify the Preview and Production deployments start, then run the two-tab checklist in `docs/ENVIRONMENTS.md`.
6. Rollback: revert the code commit. Remove `APP_ENV` from Vercel only if the reverted code no longer reads it. Drop `lean-coffee-develop` or `lean-coffee-staging` if a copy must be redone. Never drop `lean-coffee` or `air-lean-coffee`.

## Open Questions

None that change the specs or the task breakdown. The Vercel custom environment choice in D9 can be revisited after the change is in use.
