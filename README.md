# Lean Coffee

Lean Coffee is a web application for running Lean Coffee sessions. Participants add topics to a shared Kanban board, vote on the topics they want to discuss, and work through them with a synchronized discussion timer. Every change is pushed to connected participants in real time through Pusher, so the whole group sees the same board, timer, and votes without reloading. Completed sessions are kept in a discussion history, and reports summarize them with D3 visualizations.

Current version: 3.0.0

## Features

- Kanban board with drag-and-drop topic management
- Synchronized discussion timer that recovers after a page reload
- Voting with 3 votes per user and visual feedback
- Multiple boards, each with its own URL slug, optional password, and admin list
- Live updates for all participants through Pusher
- Discussion history and topic archiving
- Reports and analytics with D3 visualizations
- Bug reporting and a bug list view
- In-app changelog view
- Responsive layout with a collapsible sidebar

## Tech Stack

| Area | Technology | Version |
| --- | --- | --- |
| Runtime and package manager | Bun | Latest (see `mise.toml`) |
| Node.js (tooling) | Node.js | 22.21.0 (see `.nvmrc`) |
| Framework | Next.js, App Router, Turbopack | 16 |
| UI library | React | 19 |
| Language | TypeScript | 7 |
| Styling | Tailwind CSS, shadcn/ui on Radix UI primitives | 4, radix-ui 1 |
| Database | MongoDB with Mongoose | Mongoose 9 |
| Real-time | Pusher Channels (server `pusher` 5, client `pusher-js` 8) | 5 and 8 |
| Visualization | D3 | 7 |
| Drag and drop | @dnd-kit | 6 |
| Data fetching | SWR | 2 |
| Dates | date-fns | 4 |
| Icons | Lucide React | 1 |
| Linting | oxlint | 1 |

## Prerequisites

- **Bun.** Bun is the only supported package manager and script runner. The version is set in `mise.toml`, so `mise install` installs the expected release. You can also install Bun directly from [bun.sh](https://bun.sh/).
- **Node.js 22.21.0.** The version is pinned in `.nvmrc`. Use a version manager such as `mise`, `nvm`, or `fnm` to match it.
- **A MongoDB instance.** Use a MongoDB Atlas cluster or a local `mongod` server, for example `mongodb://localhost:27017`. The database user needs read and write access to the target database.
- **A Pusher Channels app.** You need its App ID, key, secret, and cluster. Pusher is optional for a local run, but without it real-time updates stop working.

This project does not use npm, yarn, or pnpm. Do not run those package managers in this repository.

## Quick Start

```bash
bun install
cp .env.local.example .env.local
# Edit .env.local and fill in the values described in the Environment Variables section
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Keep `.env.local` out of version control. It holds credentials.

## Environment Variables

Copy `.env.local.example` to `.env.local` and set the following variables. Variables prefixed with `NEXT_PUBLIC_` are embedded in the browser bundle at build time. Restart the dev server or rebuild after changing them.

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Server | Yes | MongoDB connection string. The application cannot start without it. |
| `APP_ENV` | Server | Yes | Runtime environment: `develop`, `staging`, or `production` (case-sensitive). The application and the migration and rollback scripts refuse to start without it. This is a breaking change for existing `.env.local` files and for every Vercel environment. |
| `MONGODB_DB_NAME` | Server | Yes | Name of the MongoDB database the application uses. It must match `APP_ENV`: `develop` uses `lean-coffee-develop`, `staging` uses `lean-coffee-staging`, and `production` uses `lean-coffee`. `air-lean-coffee` is the legacy database and is never accepted. |
| `PUSHER_APP_ID` | Server | Optional | Pusher App ID used to publish real-time events. Without it, real-time updates stop and the server logs a warning. |
| `PUSHER_KEY` | Server | Optional | Pusher app key for server-side publishing. |
| `PUSHER_SECRET` | Server | Optional | Pusher app secret for server-side publishing and channel authorization. Keep it private. |
| `PUSHER_CLUSTER` | Server | Optional | Pusher cluster for server-side publishing, for example `eu` or `us2`. |
| `NEXT_PUBLIC_PUSHER_KEY` | Client | Optional | Pusher app key used by the browser to subscribe to channels. |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | Client | Optional | Pusher cluster used by the browser to subscribe to channels. |

The environments, their databases, the Pusher apps, the Vercel scopes, and the copy and rollback steps are described in [`docs/ENVIRONMENTS.md`](./docs/ENVIRONMENTS.md).

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Starts the Next.js development server with Turbopack at `http://localhost:3000`. |
| `bun run build` | Creates a production build with Turbopack. |
| `bun run start` | Serves the production build. Run `bun run build` first. |
| `bun run lint` | Runs oxlint across the repository. |
| `bun run migrate:boards` | One-time migration of existing data to the multi-board model (`scripts/migrate-boards.ts`). Requires `APP_ENV` and `--confirm=<dbName>`. See [`docs/ENVIRONMENTS.md`](./docs/ENVIRONMENTS.md). |
| `bun run rollback:boards` | Reverts the board migration (`scripts/rollback-boards.ts`). Requires `APP_ENV` and `--confirm=<dbName>`. See [`docs/ENVIRONMENTS.md`](./docs/ENVIRONMENTS.md) and [`docs/BOARD-MIGRATION.md`](./docs/BOARD-MIGRATION.md) before running either migration. |

## Project Structure

```
.
├── docs/                    Project documentation (index in docs/README.md)
├── openspec/                OpenSpec change specifications
├── public/                  Static assets, logos, and Lottie animations
├── scripts/                 Board migration and rollback scripts
├── src/
│   ├── animations/          Lottie animation files
│   ├── app/                 Next.js App Router pages and API routes
│   │   ├── [boardSlug]/     Board page with board, history, and reports views
│   │   ├── api/             Route handlers, one route.ts per resource
│   │   ├── bugs/            Bug reports page
│   │   ├── dashboard/       Dashboard page
│   │   └── history/         Discussion history page
│   ├── components/          React components (ui/ holds shadcn/ui primitives)
│   ├── context/             React context providers (Pusher, loader)
│   ├── hooks/               Data and real-time hooks (useTopics, usePusher*)
│   ├── lib/                 API client, MongoDB connection, Pusher, changelog, utilities
│   ├── models/              Mongoose models (Board, Topic, User, AppSettings)
│   └── types/               Shared TypeScript types
├── .claude/                 Claude Code skills and commands
├── .husky/                  Git hooks
├── .windsurf/               Team coding standards and workflows
├── CHANGELOG.md             Release history
├── CLAUDE.md                Guidance for Claude Code
├── .env.local.example       Environment variable template
├── .mcp.json                Project MCP server configuration
├── mise.toml                Tool versions (Bun)
├── .nvmrc                   Node.js version
└── package.json
```

## Architecture

**Multi-board model.** Almost all data is scoped to a board. Each board has a nanoid `slug` used in its URL, an ObjectId that topics and settings reference as `boardId`, and an optional bcrypt-hashed password. Board membership and admin lists are stored on the `Board` document. Every query that reads or writes board data must filter by `boardId`.

**Client-side identity.** The application has no server-side session. The signed-in user is kept in `sessionStorage` and sent with requests as an identity field or the `X-User-Info` header. The server treats all identity values as untrusted input. Authorization checks, such as board admin rights, are validated against the database.

**API conventions.** Each route handler connects to MongoDB, performs the operation, publishes a Pusher event when other participants need to see the change, and returns JSON. Errors return `{ error }` with an appropriate HTTP status code.

**Real-time updates.** Pusher delivers live updates. Timer state and votes are stored on the `Topic` document, so a reload can recover a running discussion. Channel naming is not yet uniform across the codebase. Before adding a new event, check which channel each publisher and subscriber uses, as described in [`CLAUDE.md`](./CLAUDE.md).

**Database.** `src/lib/mongodb.ts` exports a cached `connectDB()` that is reused across hot reloads and serverless invocations.

## Development Workflow

1. **Plan non-trivial changes with OpenSpec.** For features and changes that affect more than a single file, use the OpenSpec workflow (`/opsx:propose`, `/opsx:apply`, `/opsx:archive`) in the `openspec/` directory.
2. **Branch from `main`.** Keep each branch focused on one change.
3. **Commit with Conventional Commits in English.** Use the `lc-commits` skill. Commit messages must not include AI co-author or attribution trailers.
4. **Verify before opening a pull request.** Run the following commands and fix any failures:

   ```bash
   bun run lint
   bunx tsc --noEmit
   bun run build
   ```

5. **Open a pull request** against `main` with a description of the change and how it was verified.

No test runner is configured in this repository, so there are no automated tests to run.

Coding conventions: components use `PascalCase.tsx`, utility modules use `camelCase.ts`, hooks are named `useX`, event handlers start with `handle`, and booleans start with `is`, `has`, or `should`. API inputs are validated at the route boundary.

## Working with Claude Code

This repository includes project-level configuration for Claude Code.

- **`CLAUDE.md`** provides guidance on commands, architecture, and conventions.
- **`.mcp.json`** configures the project MCP servers: `shadcn`, `chrome-devtools`, `next-devtools`, `codegraph`, and `context7`. Most run through `bunx`. `codegraph` requires its binary to be installed globally. Claude Code asks for approval the first time it loads these servers.
- **`.claude/skills/`** contains project skills. Every skill name uses the `lc-` prefix (Lean Coffee):
  - `lc-commits` for Conventional Commits in English
  - `lc-api-route` for API route handlers
  - `lc-mongo-model` for Mongoose models
  - `lc-realtime-pusher` for Pusher events and channels
  - `lc-ui-shadcn` for shadcn/ui components
  - `lc-browser-verify` for verifying changes in a browser
  - `lc-deps-security` for dependency updates and security review
  - `lc-release` for versioning and releases
- **`.claude/agents/`** defines two project agents: `lc-executor` and `lc-explorer`, both on Claude Haiku 5.5. The main Claude Code session runs on Claude Sonnet 5.5.
- **`.claude/commands/opsx/`** and the matching `openspec-*` skills provide the OpenSpec workflow.

### CodeGraph setup

Claude Code uses CodeGraph to locate code in this repository. Install the `codegraph` binary once, then build the index from the repository root:

```bash
codegraph init -y
codegraph sync
```

The `.codegraph/` directory holds a local index. It is git-ignored by its own `.gitignore`, so do not commit it.

## Documentation

| Document | Description |
| --- | --- |
| [`CHANGELOG.md`](./CHANGELOG.md) | Release history, one section per version |
| [`docs/README.md`](./docs/README.md) | Index of all project documentation |
| [`docs/ENVIRONMENTS.md`](./docs/ENVIRONMENTS.md) | Environments (`APP_ENV`), databases, Pusher apps, Vercel scopes, copy and rollback runbook |
| [`docs/README-APP.md`](./docs/README-APP.md) | Detailed application documentation. Some version details may be out of date, so `package.json` is authoritative. |
| [`docs/TESTING-GUIDE.md`](./docs/TESTING-GUIDE.md) | Testing guide |
| [`docs/LOADER_USAGE.md`](./docs/LOADER_USAGE.md) | Loading system guide |
| [`docs/BOARD-MIGRATION.md`](./docs/BOARD-MIGRATION.md) | Board migration and rollback |
| [`docs/BUN_MIGRATION.md`](./docs/BUN_MIGRATION.md) | Migration to Bun |
| [`docs/VERCEL-DEPLOYMENT-FIXES.md`](./docs/VERCEL-DEPLOYMENT-FIXES.md) | Known Vercel deployment issues and fixes |
| [`PUSHER_INTEGRATION.md`](./PUSHER_INTEGRATION.md) | Pusher integration details |
| [`TOAST-USAGE.md`](./TOAST-USAGE.md) | Toast notification usage |
| `docs/PHASE2-MIGRATION.md` through `docs/PHASE7.1-COMPLETION.md` | Historical records of the development phases |

## Deployment

The application is compatible with Vercel. To deploy it on any Node.js host, build and start it with Bun:

```bash
bun run build
bun run start
```

Before deploying:

1. Set the environment variables from the table above in your hosting platform. Set the `NEXT_PUBLIC_` variables before the build, because Next.js embeds them at build time.
2. Allow the hosting platform to reach your MongoDB instance. For MongoDB Atlas, add the platform's outbound addresses to the network access list.
3. If the target database predates the multi-board model, run the migration once with `APP_ENV`, a matching `MONGODB_DB_NAME`, and `--confirm=<dbName>`. See [`docs/ENVIRONMENTS.md`](./docs/ENVIRONMENTS.md) and [`docs/BOARD-MIGRATION.md`](./docs/BOARD-MIGRATION.md) first.
4. Check [`docs/VERCEL-DEPLOYMENT-FIXES.md`](./docs/VERCEL-DEPLOYMENT-FIXES.md) if the build or runtime fails on Vercel.

## License and Ownership

This project is owned by Improving and distributed under internal license.

Lead Developer and Architecture: [Carlos Diaz](https://github.com/cardiadev)
