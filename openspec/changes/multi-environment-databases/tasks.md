# Tasks

Known risk: the app has no test runner and no test files. Verification is manual and scripted, using the commands below. Guard checks use a placeholder `MONGODB_URI` and never connect to a real cluster, because the guard runs at import and connections are lazy.

## 1. Operator tasks (user): prerequisites

Manual steps. The agent does not run these and does not read the credentials they create. These can start now, in parallel with the implementation.

- [ ] 1.1 Create three Pusher Channels apps (develop, staging, and production, reusing the existing app for production). Verify: the Pusher dashboard lists three apps, and the six variables for each are stored in the operator's secret manager, not in the repository.
- [ ] 1.2 Create one Atlas database user per runtime environment with `readWrite` only on its own database (`lean-coffee`, `lean-coffee-develop`, `lean-coffee-staging`). Verify: each user's roles list a single database.
- [x] 1.3 Install the tools with `brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools`. Verify: `mongodump --version` and `mongorestore --version` both print a version, and `mongorestore --help` lists `--config`, `--nsFrom`, and `--nsTo`. (verified on the operator machine: mongorestore 100.16.1 lists --config, --nsFrom, --nsTo; mongodump acceptance of --config is checked by the copy script at runtime)

## 2. Implementation tasks (agent): guard, scripts, and docs

Each group lands the documentation its work calls for.

- [x] 2.1 Record the baseline before any edit: run `bun run lint` and `bunx tsc --noEmit` and note the error and warning counts and the pre-existing failing files. Verify: both counts are recorded in the apply report so the later comparison has a reference.
- [x] 2.2 Create `src/lib/environment.ts` with the three environment names, the environment-to-database mapping, and the validation function, with no imports. Verify: a `bun -e` call that imports the module and invokes its validation function with `APP_ENV=develop` and `MONGODB_DB_NAME=lean-coffee-develop` returns without error, and missing, unknown, mismatched, and `air-lean-coffee` inputs each throw with a message that names `APP_ENV` or the expected database and contains no URI.
- [x] 2.3 Wire the guard into `src/lib/mongodb.ts` after the existing presence checks. Verify: with `MONGODB_URI=mongodb://placeholder.invalid/`, `APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop bun -e "await import('./src/lib/mongodb.ts')"` exits 0 without connecting, and `APP_ENV=develop MONGODB_DB_NAME=lean-coffee` exits non-zero before any connection.
- [x] 2.4 Add the guard and the `--confirm=<dbName>` check to `scripts/migrate-boards.ts`, importing the shared module and not redeclaring the mapping. Production requires `--confirm=lean-coffee`. Verify: with placeholder URI, a run without `--confirm` exits 1 with a message naming the required flag, a run with a mismatched `--confirm` exits 1, a mismatched `APP_ENV` exits 1, and each refusal happens before the first MongoDB client is created.
- [x] 2.5 Add the same guard and `--confirm` check to `scripts/rollback-boards.ts`, keeping its `y/N` prompt after the flag check. Verify: with matching flags and answer `n` piped on stdin, the script prints `Cancelled`, exits 0, and makes no connection; with a missing or mismatched flag, it exits 1 before the prompt.
- [x] 2.6 Create `scripts/copy-database.sh` following the check order in design D4 and the credential handling in D5. Verify: `bash -n scripts/copy-database.sh` exits 0; with `MONGODB_URI` unset, `bash scripts/copy-database.sh lean-coffee lean-coffee-develop` exits non-zero with a message that refuses the target; `bash scripts/copy-database.sh air-lean-coffee air-lean-coffee` exits non-zero; `bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging-x` exits non-zero; running with no arguments prints usage; and output never contains a URI. (Real mongodump `--config` acceptance is unverified here; tool acceptance of `--config` verified in task 1.3/4.2.)
- [x] 2.7 Create `docs/ENVIRONMENTS.md` with the runbook: staging build, develop build, environment variable matrix, Pusher setup, rollback by dropping a copy database, and the two-tab verification checklist that uses `lc-browser-verify`. Verify: every command in the runbook matches the script usage text and the flags in tasks 2.4 and 2.5, and the document contains no secret values.
- [x] 2.8 Update `.env.local.example` with `APP_ENV` and the naming comments, using placeholder values only. Verify: the file lists the three `APP_ENV` values and the database name for each, and no value looks like a real connection string or key.
- [x] 2.9 Update the environment table in `README.md` to include `APP_ENV` and link to `docs/ENVIRONMENTS.md`. Verify: the table lists `APP_ENV` and the link resolves to the new file.
- [x] 2.10 Update the environment section of `CLAUDE.md` with `APP_ENV`, the mapping, the Vercel scope rule, and the copy script path. Verify: the section matches design D9 and the runbook.
- [x] 2.11 Update `.claude/skills/lc-mongo-model/SKILL.md` to describe the `APP_ENV` guard, the `--confirm` flag, and the rule that migrations are not run against a real database without user confirmation. Verify: the "Running against a real database" section names both the guard and the flag.

## 3. Integration verification (agent)

Run after group 2 is complete. Each check is compared with the baseline from task 2.1.

- [x] 3.1 Run `bun run lint`. Verify: error and warning counts equal the baseline, and no new finding appears in a file changed by this change.
- [x] 3.2 Run `bunx tsc --noEmit`. Verify: exit code 0.
- [x] 3.3 Run `APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop bun run build` with `MONGODB_URI` from the environment. Verify: exit code 0. Inline variables take precedence over `.env.local`, so this does not depend on the local file being repointed. If the build needs a reachable database, record that and defer this check to task 4.6.
- [x] 3.4 Run the guard matrix across all four entry points (`mongodb.ts`, `migrate-boards.ts`, `rollback-boards.ts`, `copy-database.sh`) for these pairs: develop with `lean-coffee-develop` passes; develop with `lean-coffee` fails; staging with `lean-coffee-staging` passes; staging with `air-lean-coffee` fails; production with `lean-coffee` passes; production with `lean-coffee-staging` fails; unset `APP_ENV` fails. Verify: every result matches, and no run opens a connection.
- [x] 3.5 Re-check the diff against the file list in proposal.md. Verify: only the named files changed, and `git status` shows no staged changes and no changes to `.env*` files.

## 4. Operator tasks (user): data, deployment, and runtime checks

Run only after group 3 passes. Use temporary copy users from task 4.1 for each copy run and delete them afterward.

- [ ] 4.1 Create a temporary copy user with `read` on `air-lean-coffee` and `readWrite` on `lean-coffee-staging`. Record the document count per collection in `air-lean-coffee` before the copy. Verify: the count is recorded for later comparison.
- [ ] 4.2 Run `bash scripts/copy-database.sh air-lean-coffee lean-coffee-staging --dry-run`, then run it without `--dry-run`. Verify: the dry run prints the plan and writes nothing; the real run ends with source and target counts equal per collection, and the source counts are unchanged afterward.
- [ ] 4.3 Run the migration against the copy: `APP_ENV=staging MONGODB_DB_NAME=lean-coffee-staging bun run scripts/migrate-boards.ts --confirm=lean-coffee-staging`. Verify: the output reports the default board created on first run, and a second run reports that it already exists and writes nothing. Confirm `air-lean-coffee` counts are unchanged.
- [ ] 4.4 Create a temporary copy user with `read` on `lean-coffee` and `readWrite` on `lean-coffee-develop`. Run `bash scripts/copy-database.sh lean-coffee lean-coffee-develop --dry-run`, then the real copy. Verify: per-collection counts match, and `lean-coffee` counts are unchanged.
- [ ] 4.5 Set the Vercel environment variables per design D9, including `APP_ENV` and the pinned `MONGODB_DB_NAME=lean-coffee` for Production. Verify: the Vercel UI shows the expected values in each scope, and the Pusher values differ between Preview and Production.
- [ ] 4.6 Repoint `.env.local` to `APP_ENV=develop`, `MONGODB_DB_NAME=lean-coffee-develop`, and the six develop Pusher values, then run `bun run dev` and stop it. Verify: the dev server starts without a guard error, and the board list loads from the develop database.
- [ ] 4.7 Merge and deploy. Redeploy after the `NEXT_PUBLIC_` Pusher values change. Verify: the Preview and Production deployments start, and the production board list matches its pre-deploy state.
- [ ] 4.8 Run the two-tab checklist in `docs/ENVIRONMENTS.md` on develop and on Preview. Verify: a topic change in one tab appears in the other tab of the same environment, and does not appear in a tab on the other environment.
- [ ] 4.9 Delete the temporary copy users from task 4.1 and task 4.4. Verify: the Atlas user list shows only the three runtime users.
