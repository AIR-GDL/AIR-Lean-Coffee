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
bun run migrate:boards      # one-off data migration to the multi-board model (scripts/migrate-boards.ts)
bun run rollback:boards     # reverts the board migration (scripts/rollback-boards.ts)
```

There is no test runner configured and no test files in the repo. Do not assume `bun test` or a `test` script exists; verify with `package.json` first.

Required environment variables live in `.env.local` (copy from `.env.local.example`):
- `MONGODB_URI` and `MONGODB_DB_NAME`. `src/lib/mongodb.ts` throws at import time if either is missing. `MONGODB_DB_NAME` is not in `.env.local.example` yet.
- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` (server).
- `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` (client).

Missing Pusher variables do not crash the app. Server code logs a warning and falls back to `null`, and real-time updates stop.

## Architecture

**Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind 4 with shadcn/ui (Radix primitives), MongoDB via Mongoose, Pusher for real-time, D3 for reports, `@dnd-kit` for drag and drop.

**Multi-board model.** Almost everything is scoped to a board. A board has a nanoid `slug` used in the URL (`src/app/[boardSlug]/page.tsx`), an ObjectId `_id` used as `boardId` on topics and settings, and optional bcrypt-hashed password. `GET /api/boards/[slug]` strips the password hash and returns `hasPassword` instead. Membership and admin lists live on the `Board` document. The root `/` shows the board list. When adding a route or query, take `boardId` and filter by it. Unscoped queries leak data across boards.

**Route layout.** Pages in `src/app/` are thin shells. The board page (`[boardSlug]/page.tsx`) switches between the board, history, and reports views in `src/components/`. The API lives in `src/app/api/`, one `route.ts` per resource. Route handlers follow one pattern: `await connectDB()`, do the work, trigger a Pusher event if the change is visible to others, then return JSON. Errors return `{ error }` with a status code. In Next 16, `params` is a Promise, so always `await params`.

**Client data flow.** `src/lib/api.ts` is the single fetch layer for the client. Data hooks in `src/hooks/` (`useTopics`, `useUsers`) wrap it. Real-time hooks (`usePusher*`) subscribe to Pusher channels and update local state through callbacks. Both `PusherContext` and the hooks reach Pusher through `src/lib/pusher-client.ts`.

**Database layer.** `src/lib/mongodb.ts` exports a cached `connectDB()`, reused across hot reloads and serverless invocations, with `bufferCommands: false`. Models in `src/models/` guard with `mongoose.models.X ||` to avoid recompilation errors in dev. `mongoose` is listed in `serverExternalPackages` in `next.config.ts`; keep it there.

**Identity is client-side.** There is no server session. The signed-in user is stored in `sessionStorage` under `lean-coffee-user` (name and email). The client sends it to the server as the `X-User-Info` header for Pusher presence auth, and API bodies carry `email` or `requestedByEmail` fields. Treat every identity field the server receives as untrusted client input. Authorization checks such as board admin rights need to be validated against the database, not just against values the client sent.

**Real-time (Pusher).** Two server-side Pusher modules exist: `src/lib/pusher-server.ts` (used by most routes, returns `null` without env vars) and `src/lib/pusher.ts` (used by `api/pusher/topics`). Event names and channel constants are duplicated between `pusher-server.ts` and `pusher-client.ts`; keep them in sync when adding events.

Channel naming is inconsistent across code paths, so check before adding a new event:
- `POST /api/topics` and `POST /api/pusher/event` publish to `lean-coffee-<boardId>`.
- `usePusher` subscribes to the unscoped `lean-coffee` channel.
- `usePusherTopics` subscribes to `topics-<boardId>`, and `/api/pusher/topics` publishes to whatever channel the client sends.

Confirm which channel a subscriber actually receives on before assuming an event will arrive.

**Timer and voting state.** Timer state is persisted on the `Topic` document (`discussionStartTime`, `discussionDurationMinutes`, `totalTimeDiscussed`, `finalVotes`) so a reload can recover a running discussion. Board settings (including timer duration) are read and written through `api/settings`, which is board-scoped. Votes are per user email (`votedBy`), with 3 votes per user.

**Versioning.** `package.json` version and `src/lib/version.ts` (`APP_VERSION`) must match. `CHANGELOG.md` is the release log, with one section per version.

## Conventions

The `.windsurf/rules/` directory holds the team's coding standards, and they apply here too. The most important points:
- Components use `PascalCase.tsx`. Utility modules use `camelCase.ts`. Hooks are `useX`.
- Event handlers start with `handle`. Booleans start with `is`, `has`, or `should`.
- Early returns over nested conditionals. Strict TypeScript. Validate API inputs at the route boundary.
- Commits follow Conventional Commits in English. Use the `lc-commits` skill in `.claude/skills/`.
- Every project skill in `.claude/skills/` uses the `lc-` prefix (Lean Coffee), for example `lc-commits`. Never add AI co-author or attribution trailers to commits.

Some docs are out of date. `docs/README-APP.md` still says Next.js 15, and the current version is 16.3.5. Trust `package.json` and the code over the docs.
