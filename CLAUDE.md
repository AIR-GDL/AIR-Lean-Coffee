# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Bun is the package manager and runtime (see `mise.toml`, `.nvmrc`). Use `bun`, not npm, for installs.

```bash
bun install                 # install dependencies
bun run dev                 # Next.js dev server with Turbopack (http://localhost:3000)
bun run build               # production build (Turbopack)
bun run start               # serve the production build
bun run lint                # oxlint over the repo (ESLint was removed)
bun run migrate:boards      # one-off data migration to the multi-board model (needs APP_ENV and --confirm, see Environment)
bun run rollback:boards     # reverts the board migration (needs APP_ENV and --confirm, see Environment)
bun run migrate:auth --dry-run   # reports the Better Auth migration plan and writes nothing (needs APP_ENV, see Environment)
bun run migrate:auth --confirm=<dbName> [--signup-domains=improving.com]   # ensures auth indexes and links accounts (needs APP_ENV and --confirm)
bash scripts/copy-database.sh <source-db> <target-db> [--dry-run]   # copy into a develop or staging database
```

There is no test runner configured and no test files in the repo. Do not assume `bun test` or a `test` script exists; verify with `package.json` first.

`bun run lint` currently reports known pre-existing errors: `set-state-in-effect`, `exhaustive-deps`, and unused variables in a few components. Compare lint output against that baseline and do not treat those existing errors as regressions from your change.

Required environment variables live in `.env.local` (copy from `.env.local.example`):
- `APP_ENV` (required). One of `develop`, `staging`, `production`, case-sensitive. The app and the migration and rollback scripts refuse to start without it or when it does not match `MONGODB_DB_NAME`. This is a breaking change: existing `.env.local` files and every Vercel environment must set it.
- `MONGODB_URI` and `MONGODB_DB_NAME`. `src/lib/mongodb.ts` throws at import time if either is missing or if the guard fails. `MONGODB_DB_NAME` must match `APP_ENV`:
  - `develop` uses `lean-coffee-develop`.
  - `staging` uses `lean-coffee-staging`.
  - `production` uses `lean-coffee`.
  - `air-lean-coffee` is the legacy database. It is a read-only copy source and is never an application target.
- The mapping lives in `src/lib/environment.ts`, which the app and the scripts import. Do not redeclare it in a script.
- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` (server).
- `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` (client). These are inlined at build time, so redeploy after changing them.
- `BETTER_AUTH_SECRET` (required, different per environment, never committed) and `BETTER_AUTH_URL` (public origin of the deployment, used in email links).
- `EMAIL_PROVIDER` (`console`, `smtp` or `resend`). `console` is allowed only when `APP_ENV=develop`. `EMAIL_FROM` is the sender for `smtp` and `resend`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (when `EMAIL_PROVIDER=smtp`) and `RESEND_API_KEY` (when `EMAIL_PROVIDER=resend`). See `docs/ENVIRONMENTS.md`, "Authentication and email".

Vercel scope rule: Production sets `APP_ENV=production` and `MONGODB_DB_NAME=lean-coffee` (pinned explicitly) with the production Pusher app. Preview sets `APP_ENV=staging` and `MONGODB_DB_NAME=lean-coffee-staging` with the staging Pusher app, and all Preview deployments share the staging database. Local `.env.local` uses `develop` and `lean-coffee-develop` with the develop Pusher app. Each environment has its own Pusher Channels app.

Database copies and scripts: `bash scripts/copy-database.sh <source-db> <target-db> [--dry-run]` copies `lean-coffee` or `air-lean-coffee` into `lean-coffee-develop` or `lean-coffee-staging` only. It needs `MONGODB_URI` exported in the shell and `mongodb-database-tools` installed. The migration and rollback scripts require `--confirm=<dbName>` equal to `MONGODB_DB_NAME` (for production, `--confirm=lean-coffee`) before any write. Do not run a copy, migration, or rollback against a real database unless the user has confirmed the target. The runbook is `docs/ENVIRONMENTS.md`.

Missing Pusher variables do not crash the app. Server code logs a warning and falls back to `null`, and real-time updates stop.

## Architecture

**Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind 4 with shadcn/ui (Radix primitives), MongoDB via Mongoose, Pusher for real-time, D3 for reports, `@dnd-kit` for drag and drop.

**Multi-board model.** Almost everything is scoped to a board. A board has a nanoid `slug` used in the URL (`src/app/[boardSlug]/page.tsx`), an ObjectId `_id` used as `boardId` on topics and settings, and optional bcrypt-hashed password. `GET /api/boards/[slug]` strips the password hash and returns `hasPassword` instead. Membership and admin lists live on the `Board` document. The root `/` shows the board list. When adding a route or query, take `boardId` and filter by it. Unscoped queries leak data across boards.

**Route layout.** Pages in `src/app/` are thin shells. The board page (`[boardSlug]/page.tsx`) switches between the board, history, and reports views in `src/components/`. The API lives in `src/app/api/`, one `route.ts` per resource. Route handlers follow one pattern: `await connectDB()`, do the work, trigger a Pusher event if the change is visible to others, then return JSON. Errors return `{ error }` with a status code. In Next 16, `params` is a Promise, so always `await params`.

**Client data flow.** `src/lib/api.ts` is the single fetch layer for the client. Data hooks in `src/hooks/` (`useTopics`, `useUsers`) wrap it. Real-time hooks (`usePusher*`) subscribe to Pusher channels and update local state through callbacks. Both `PusherContext` and the hooks reach Pusher through `src/lib/pusher-client.ts`, and `PusherContext` reference-counts subscriptions.

**Database layer.** `src/lib/mongodb.ts` exports a cached `connectDB()`, reused across hot reloads and serverless invocations, with `bufferCommands: false`. Models in `src/models/` guard with `mongoose.models.X ||` to avoid recompilation errors in dev. `mongoose` is listed in `serverExternalPackages` in `next.config.ts`; keep it there.

**Identity and sessions.** Users sign in with email and password through Better Auth (`src/lib/auth.ts`, mounted at `src/app/api/auth/[...all]/route.ts`). Email must be verified before the first sign-in. The server keeps a session cookie. Routes call `requireSessionUser(request)` from `src/lib/server/session.ts` to get the app `User`, or a 401. Never trust identity from headers or request bodies (`X-User-Info`, `X-Requested-By-Email`, `email`, `requestedByEmail` are gone). Board admin rights and membership are checked in the database for the session user. On the client, `useCurrentUser` (`src/hooks/useCurrentUser.ts`) reads the signed-in user from `/api/me`, and `src/lib/auth-client.ts` handles sign-in, sign-up and sign-out. Email is sent by `sendEmail()` in `src/lib/server/email.ts`. Sign-up domain rules live in the global settings (`signupAllowedDomains`) and each board can limit joins (`allowedEmailDomains`).

**Real-time (Pusher).** Every board event travels on that board's channel, `lean-coffee-<boardId>`, and presence is per board, `presence-lean-coffee-<boardId>`. Channel and event names live only in `src/lib/realtime.ts`, which the server and the client both import. Routes publish with `triggerBoardEvent` from `src/lib/pusher-server.ts` after their write. Clients publish only unstored coordination events (`CLIENT_EVENTS`) through `POST /api/pusher/event`. That route and the presence auth route (`/api/pusher/auth`) read the session cookie, not `X-User-Info`, and check board membership in the database. Without a session they return 401. Components listen with `useBoardChannel(boardId, handlers)`. See the `lc-realtime-pusher` skill before adding an event.

**Timer and voting state.** Timer state is persisted on the `Topic` document (`discussionStartTime`, `discussionDurationMinutes`, `discussionExtraSeconds`, `totalTimeDiscussed`, `finalVotes`) so a reload can recover a running discussion. Board settings (including timer duration) are read and written through `api/settings`, which is board-scoped. Votes are per user email (`votedBy`), with 3 votes per user.

**Versioning.** `package.json` version and `src/lib/version.ts` (`APP_VERSION`) must match. `CHANGELOG.md` is the release log, with one section per version.

## Conventions

The `.windsurf/rules/` directory holds the team's coding standards, and they apply here too. The most important points:
- Components use `PascalCase.tsx`. Utility modules use `camelCase.ts`. Hooks are `useX`.
- Event handlers start with `handle`. Booleans start with `is`, `has`, or `should`.
- Early returns over nested conditionals. Strict TypeScript. Validate API inputs at the route boundary.
- Commits follow Conventional Commits in English. Use the `lc-commits` skill in `.claude/skills/`.
- Every project skill in `.claude/skills/` uses the `lc-` prefix (Lean Coffee), for example `lc-commits`. Never add AI co-author or attribution trailers to commits.

Some docs are out of date. `docs/README-APP.md` still says Next.js 15. The project is on Next.js 16. For the exact installed version, trust `package.json` and the code over the docs.

## Working agreement

The main session runs on Sonnet 5.5. It thinks, plans, and reviews. All execution is delegated to subagents running Haiku 5.5: file edits, shell commands, builds, lint and typecheck runs, and codebase searches. Use the project agents `lc-executor` (execution) and `lc-explorer` (read-only search), or the Agent tool with `model: haiku` for other delegated work. Launch independent subagents in parallel, in a single message with multiple tool calls.

Opus, Fable and Mythos are not approved models under company policy. Do not suggest or switch to them. Requests for an exception go to Global IT Services.

## CodeGraph first

In this repo, always use CodeGraph before grep, find, or reading files when you locate or explain code. Use the MCP tool `codegraph_explore` with `projectPath` set to the repo root, or the shell command `codegraph explore "<symbols or question>"`. Before you change a symbol, run `codegraph callers <symbol>`, `codegraph callees <symbol>`, or `codegraph impact <symbol>` to see what depends on it. Fall back to Grep and Read only for non-code files (docs, config, Markdown) or when CodeGraph returns nothing.

Setup on a fresh clone:

```bash
codegraph init -y    # once, in the repo root, after installing the codegraph binary (v1.6.x)
codegraph sync       # after pulling or after large edits; the MCP server also keeps the index live
```

The `.codegraph/` index is local only. Never commit or share it. Its own `.gitignore` excludes it from git.

The `lc-explorer` agent uses CodeGraph by default, and `lc-executor` runs `codegraph explore` before grep or broad reads.

Environment safety: the index does not include `.env*` files. Never paste environment values into prompts, CodeGraph queries, or docs. If a CodeGraph result points at an env file, stop and report it.

## OpenSpec

Every non-trivial change starts with an OpenSpec change proposal in the `openspec/` directory. Use the OpenSpec skills and commands available in `.claude/` (for example `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, and the `opsx:*` commands). Trivial fixes such as typos and dependency bumps may skip the proposal.

The OpenSpec CLI is installed globally. Use `openspec list` to see active changes and `openspec validate <change>` to check a proposal before implementing it.

## Language

All code, code comments, docs, specs, commit messages, and skill files are written in English. Chat with the user may be in Spanish.

## Skills and MCPs

Project skills live in `.claude/skills/`. All of them use the `lc-` prefix.

| Skill | Purpose |
| --- | --- |
| `lc-commits` | Create Conventional Commits in English, with no AI attribution trailers. |
| `lc-api-route` | Build or review App Router route handlers that follow the `connectDB`, Pusher, and `{ error }` response pattern. |
| `lc-mongo-model` | Create or change Mongoose models with the `mongoose.models` guard and board scoping. Covers migrations, which need the `APP_ENV` guard and `--confirm`, and are never run against a real database without user confirmation. |
| `lc-realtime-pusher` | Add or change Pusher events and channels, keeping server and client constants in sync. |
| `lc-ui-shadcn` | Build UI with shadcn/ui, Radix primitives, and Tailwind 4 under the component conventions. |
| `lc-browser-verify` | Verify a change in the running app in a browser. |
| `lc-deps-security` | Review and update dependencies with security checks. |
| `lc-release` | Cut a release: match `package.json` and `src/lib/version.ts`, and add a `CHANGELOG.md` section. |

The `.mcp.json` file configures these MCP servers:

| Server | When to use it |
| --- | --- |
| `shadcn` | Look up and add shadcn/ui components from registries before hand-writing UI primitives. |
| `chrome-devtools` | Inspect the running app in Chrome: console, network, DOM, screenshots, and performance traces. |
| `next-devtools` | Inspect the Next.js dev server and its errors, and check Next 16 behavior. |
| `codegraph` | Locate and trace code through the symbol graph. This repo is indexed in `.codegraph/`, and it is the first tool to use for code questions. |
| `context7` | Fetch current library docs for Next.js, Mongoose, Pusher, Tailwind, and other dependencies. Prefer it over memory for API syntax. |
