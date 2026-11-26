# Proposal

## Why

Lean Coffee currently has one usable database, `lean-coffee`, which is the production data. Local development points at whatever `MONGODB_DB_NAME` the developer has in `.env.local`, and the legacy `air-lean-coffee` database still exists from before the multi-board migration. Nothing in the app or scripts stops a developer or a deployment from writing to the wrong database, and real-time events from a development machine can reach real users because all environments share one Pusher app and board ObjectIds collide once data is copied.

We need separate develop and staging databases, a copy of production data for develop, a staging database built from the legacy data and migrated to the v3 schema, and a startup guard so the app and the migration scripts refuse to run against a database that does not match their environment.

## What Changes

- Add a required `APP_ENV` variable with the values `develop`, `staging`, and `production`. Each value maps to exactly one database: `lean-coffee-develop`, `lean-coffee-staging`, and `lean-coffee`.
- Add a startup guard in `src/lib/mongodb.ts` that throws before any connection when `APP_ENV` is missing or invalid, or when `MONGODB_DB_NAME` does not match the database expected for `APP_ENV`. The mapping lives in one shared module, `src/lib/environment.ts`, that both the app and the scripts import.
- The legacy `air-lean-coffee` database is never a valid application target. It is only a read-only source for the staging copy.
- Add `scripts/copy-database.sh` to copy a database into a new, empty target using `mongodump` and `mongorestore`. The script refuses unsafe targets, keeps credentials out of process arguments, and prints only database names and collection counts.
- Require the same `APP_ENV` guard in `scripts/migrate-boards.ts` and `scripts/rollback-boards.ts`. Both scripts also require `--confirm=<dbName>` equal to the target database name before any write. When `APP_ENV=production`, the flag must name `lean-coffee`.
- Document the environment setup, copy order, Pusher setup, rollback, and verification in `docs/ENVIRONMENTS.md`.
- Update `.env.local.example`, the README environment table, the CLAUDE.md environment section, and the `lc-mongo-model` skill to describe `APP_ENV`, the database naming, and the confirmation rule for scripts.
- Operators create three Pusher Channels apps (one per environment), per-environment Atlas database users with access limited to their own database, and the Vercel environment variables. These are operator tasks, not code changes.

**BREAKING**: `APP_ENV` becomes required. The app and both scripts fail at startup until it is set, in local `.env.local` and in every Vercel environment. Vercel must be configured before the new build is deployed.

## Capabilities

### New Capabilities

- `environment-configuration`: How the app determines its environment from `APP_ENV`, which database each environment may use, and the startup guard that enforces the mapping for the app and the scripts.
- `database-operations`: The safety rules for copying databases and for running migration and rollback scripts against a database, including target checks, confirmation flags, credential handling, and read-only treatment of the legacy database.

### Modified Capabilities

None. `openspec/specs/` contains no capabilities yet, so there are no existing requirements to modify.

## Impact

- Code: `src/lib/mongodb.ts`, new `src/lib/environment.ts`, `scripts/migrate-boards.ts`, `scripts/rollback-boards.ts`, new `scripts/copy-database.sh`.
- Documentation and tooling guidance: `.env.local.example`, `README.md` environment table, `CLAUDE.md` environment section, `.claude/skills/lc-mongo-model/SKILL.md`, `docs/README.md` index entry, a note in `docs/BOARD-MIGRATION.md` (its old commands no longer work without `APP_ENV` and `--confirm`), new `docs/ENVIRONMENTS.md`.
- Data: `lean-coffee` is not modified. `air-lean-coffee` is only read. `lean-coffee-develop` and `lean-coffee-staging` are created as new databases and are the only write targets of the copy and migration steps.
- Infrastructure: three Pusher Channels apps, per-environment Atlas users, and Vercel environment variables for Production and Preview scopes. `NEXT_PUBLIC_` Pusher values are inlined at build time, so Vercel needs a redeploy after they change.
- Dependencies: `mongodb-database-tools` (`brew tap mongodb/brew && brew trust --formula mongodb/brew/mongodb-database-tools && brew install mongodb-database-tools`) is required on the operator machine. No npm package changes.
- Out of scope: package.json scripts (the copy script is run directly with `bash`), anonymizing copied user data, the release version bump and CHANGELOG entry, and changes to the Pusher channel naming in the app code.
