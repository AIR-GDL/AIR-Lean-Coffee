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
- `connectDB()` throws at import if `MONGODB_URI` or `MONGODB_DB_NAME` is missing. Never read or print `.env.local`.

## Schema changes and existing data

Adding an optional field needs no migration: old documents return `undefined`, so give the field a `default` or handle `undefined` in code. Renaming, making a field required, changing a type, or adding a unique index needs a migration.

## Migration scripts

Two scripts exist and show the pattern:

- `scripts/migrate-boards.ts` runs `bun run migrate:boards`. It uses the raw `mongodb` driver, not Mongoose, loads `.env.local` by hand, checks for an existing board first so it is safe to re-run, then updates documents and creates indexes.
- `scripts/rollback-boards.ts` runs `bun run rollback:boards`. It asks `y/N` before it changes anything, then unsets fields and drops the `boards` collection.

`package.json` maps `migrate:boards` and `rollback:boards` to those files. Run a new script with `bun run scripts/<name>.ts` or add a matching `package.json` script.

A new migration script should:

1. Load `MONGODB_URI` and `MONGODB_DB_NAME` the same way the existing scripts do, and exit if either is missing.
2. Be idempotent. Check first, then write only documents that need it, using `{ field: { $exists: false } }` filters.
3. Print counts before and after, and a verification step, as `migrate-boards.ts` does.
4. Ask for confirmation before any destructive step, as `rollback-boards.ts` does with `readline`.
5. Ship with a rollback script when the change is not trivially reversible, and avoid hardcoded emails. `migrate-boards.ts` has no confirmation prompt, so add one to any new script that writes.

## Running against a real database

Do not run `bun run migrate:boards`, `bun run rollback:boards`, or any script that writes to MongoDB without the user's explicit confirmation in the current conversation. Before running, state the target database name from `MONGODB_DB_NAME` and the expected changes, and wait for a yes. Prefer dry-run output (counts only) first. If the user has no local database, say so and do not point a script at production.

## Checklist

1. Read the existing model and one route that uses it.
2. Use the `mongoose.models.X ||` guard and the `I<Name>` interface.
3. Add `index: true` to lookup fields and `ref` to ObjectId references.
4. Add `boardId` to any board-owned collection and filter every query by it.
5. Confirm `mongoose` is still in `serverExternalPackages` in `next.config.ts`.
6. For a data change, write an idempotent script in `scripts/` with a rollback and a confirmation step.
7. Do not run any script against a real database until the user confirms. Run `bun run lint` and `bun run build` after the change.
