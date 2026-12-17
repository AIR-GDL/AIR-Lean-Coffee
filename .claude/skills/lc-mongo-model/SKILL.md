---
name: lc-mongo-model
description: Add or change a Mongoose model in the Lean Coffee app (src/models/), including schema fields, indexes, boardId scoping, the hot-reload guard, and one-off data migrations in scripts/. Use when adding a collection, adding or renaming a field, adding an index, or writing or reviewing a migration or rollback script for MongoDB.
---

# Lean Coffee Mongoose models and migrations

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

Models live in `src/models/`: `Board.ts`, `Topic.ts`, `User.ts`, `AppSettings.ts`. Connection is in `src/lib/mongodb.ts`. Migrations are in `scripts/`. Read the model you are changing and one route that uses it before editing.

## Model file shape

Follow `src/models/Topic.ts`, which is the most consistent of the four:

```ts
import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ITopic extends Document {
  boardId: mongoose.Types.ObjectId;
  title: string;
  status: 'to-discuss' | 'discussing' | 'discussed';
}

const TopicSchema = new Schema<ITopic>({
  boardId: {
    type: Schema.Types.ObjectId,
    ref: 'Board',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
  },
  status: {
    type: String,
    enum: ['to-discuss', 'discussing', 'discussed'],
    default: 'to-discuss',
  },
});

// Prevent model recompilation in development
const Topic: Model<ITopic> = mongoose.models.Topic || mongoose.model<ITopic>('Topic', TopicSchema);

export default Topic;
```

Rules that follow from this shape:

- Export an `I<Name> extends Document` interface and type the schema and model with it.
- Keep the `mongoose.models.X ||` guard. Next.js hot reload re-evaluates the module, and without the guard `mongoose.model` throws `OverwriteModelError`.
- Use `ref: 'Board'` (or `'User'`) on ObjectId fields that point at another collection.

Do not copy `AppSettings.ts`: it has no `Document` interface, an untyped export, and a `pre('save')` count check that the `unique: true` index on `boardId` already replaces.

## boardId scoping and indexes

Board-owned collections (`topics`, `appsettings`) must carry a `boardId` field indexed with `index: true`. The `boards` collection has a unique slug:

```ts
slug: {
  type: String,
  required: true,
  unique: true,
  default: () => nanoid(10),
  index: true,
},
```

- Every query on a board-owned collection must filter by `boardId`. This is a rule for queries, not just schemas.
- Add a compound index when a route filters by `boardId` plus another field often, for example `TopicSchema.index({ boardId: 1, status: 1 });`. This is a suggestion; no compound index exists yet, so measure before adding one.
- A `unique` index that already exists in production is not changed by editing the schema. Changing `unique` or `index` on a live collection needs a migration step that builds or drops the index.

## Connection and runtime config

- `src/lib/mongodb.ts` caches the connection on `global.mongoose` and sets `bufferCommands: false`. Call `await connectDB()` before any model query in a route. Calling a model without a connection fails at once.
- `next.config.ts` lists Mongoose in `serverExternalPackages`:

```ts
const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose"],
};
```

Keep `mongoose` there. Commit `69c6bdf` fixed a Turbopack external module resolution failure under the Bun runtime; check its diff before changing this setting.
- `connectDB()` throws at import if `MONGODB_URI` or `MONGODB_DB_NAME` is missing, or if the `APP_ENV` guard fails. `APP_ENV` is required and must match `MONGODB_DB_NAME` (`develop` to `lean-coffee-develop`, `staging` to `lean-coffee-staging`, `production` to `lean-coffee`). The mapping lives in `src/lib/environment.ts`. Never read or print `.env.local`.

## Schema changes and existing data

Adding an optional field needs no migration: old documents return `undefined`, so give the field a `default` or handle `undefined` in code. Renaming, making a field required, changing a type, or adding a unique index needs a migration.

## Migration scripts

Two scripts exist and show the pattern:

- `scripts/migrate-boards.ts` runs `bun run migrate:boards`. It uses the raw `mongodb` driver, not Mongoose, loads `.env.local` by hand, checks for an existing board first so it is safe to re-run, then updates documents and creates indexes.
- `scripts/rollback-boards.ts` runs `bun run rollback:boards`. It asks `y/N` before it changes anything, then unsets fields and drops the `boards` collection.

`package.json` maps `migrate:boards` and `rollback:boards` to those files. Run a new script with `bun run scripts/<name>.ts` or add a matching `package.json` script.

A new migration script should:

1. Load `MONGODB_URI` and `MONGODB_DB_NAME` the same way the existing scripts do, exit if either is missing, and call `validateEnvironmentConfig(process.env.APP_ENV, MONGODB_DB_NAME)` from `src/lib/environment.ts` before any MongoDB client is created. Do not redeclare the mapping.
2. Require `--confirm=<dbName>` equal to `MONGODB_DB_NAME` before any write, as `migrate-boards.ts` and `rollback-boards.ts` do.
3. Be idempotent. Check first, then write only documents that need it, using `{ field: { $exists: false } }` filters.
4. Print counts before and after, and a verification step, as `migrate-boards.ts` does.
5. Ask for confirmation before any destructive step, as `rollback-boards.ts` does with `readline`.
6. Ship with a rollback script when the change is not trivially reversible, and avoid hardcoded emails. `migrate-boards.ts` still has a hardcoded admin list, which is a known item.

## Running against a real database

Scripts that write to MongoDB have three guards:

1. The `APP_ENV` guard. `APP_ENV` must be `develop`, `staging`, or `production`, and `MONGODB_DB_NAME` must be the database that value maps to. `validateEnvironmentConfig` in `src/lib/environment.ts` refuses a missing or unknown `APP_ENV`, a mismatch, and `air-lean-coffee` as a target, before any connection. The migration and rollback scripts run it first.
2. The `--confirm=<dbName>` flag. `scripts/migrate-boards.ts` and `scripts/rollback-boards.ts` refuse to write unless the flag equals `MONGODB_DB_NAME`. For `APP_ENV=production` the flag must be `--confirm=lean-coffee`. The rollback script also keeps its `y/N` prompt.
3. The copy script. `bash scripts/copy-database.sh <source-db> <target-db> [--dry-run]` copies only `lean-coffee` or `air-lean-coffee` into `lean-coffee-develop` or `lean-coffee-staging`, and refuses a non-empty target. It reads `MONGODB_URI` from the environment, never from an argument.

Rules for this skill:

- Do not run `bun run migrate:boards`, `bun run rollback:boards`, the copy script, or any other command that writes to MongoDB unless the user has confirmed, in the current conversation, the exact command and the target database name. Before asking, state the target from `APP_ENV` and `MONGODB_DB_NAME`, the expected changes, and the dry-run result if there is one. Then wait for a yes.
- The user runs database copies themselves, with their own `MONGODB_URI` exported in their shell. Do not ask for, print, or handle connection strings or credentials.
- Migrations are never pointed at `air-lean-coffee`. Staging is built by copying `air-lean-coffee` to `lean-coffee-staging` and then migrating `lean-coffee-staging` with `APP_ENV=staging`, `MONGODB_DB_NAME=lean-coffee-staging`, and `--confirm=lean-coffee-staging`.
- Production (`lean-coffee`) is changed only by an explicit user-run migration with `--confirm=lean-coffee`. Never target it to test a change.
- Prefer dry-run output (counts only) first. If the user has no local database, say so and do not point a script at production.
- The command sequence, Vercel scopes, and rollback steps are in `docs/ENVIRONMENTS.md`.

## Checklist

1. Read the existing model and one route that uses it.
2. Use the `mongoose.models.X ||` guard and the `I<Name>` interface.
3. Add `index: true` to lookup fields and `ref` to ObjectId references.
4. Add `boardId` to any board-owned collection and filter every query by it.
5. Confirm `mongoose` is still in `serverExternalPackages` in `next.config.ts`.
6. For a data change, write an idempotent script in `scripts/` with a rollback and a confirmation step.
7. Do not run any script against a real database until the user confirms. Run `bun run lint` and `bun run build` after the change.
