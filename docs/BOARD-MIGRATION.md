# Board System Migration Guide

> **Note:** Since the `multi-environment-databases` change, `scripts/migrate-boards.ts` and `scripts/rollback-boards.ts` require `APP_ENV` to be set, and a `--confirm=<dbName>` flag that matches the target database, before they connect. The commands and examples below predate that change and are kept as historical reference. For current commands, see [`ENVIRONMENTS.md`](./ENVIRONMENTS.md).

This document describes the migration from a single global board to a multi-board system with nanoId-based URLs, password protection, board-level admin management, and user-board relationships.

## New Environment Variables

Add the following to your `.env.local`:

```bash
# Database name (required — no default)
MONGODB_DB_NAME=lean-coffee
```

> **Important:** `MONGODB_DB_NAME` is **required**. The application will throw an error on startup if it is not defined.

## Breaking Changes

1. **Routing**: The board UI moved from `/` to `/[boardSlug]` (e.g., `/xM0AJXRiit`). The root `/` now shows a board list after login.
2. **Topics require `boardId`**: All topic creation and fetching now requires a `boardId` field/query param.
3. **Settings are per-board**: `AppSettings` now has a `boardId` field. One settings document per board.
4. **Users have `boards` array**: Users now track which boards they belong to.
5. **Pusher channels are board-scoped**: Channels now include boardId (e.g., `lean-coffee-<boardId>` instead of `lean-coffee`).
6. **All "AIR" branding removed**: Renamed to "Lean Coffee" throughout.

## New Dependencies

- `nanoid` — Generates unique board slugs
- `bcryptjs` / `@types/bcryptjs` — Password hashing for board protection

## MongoDB Migration Steps

### 1. Create `boards` collection

A new `boards` collection will be created automatically by Mongoose when the first board is created. Schema:

```json
{
  "slug": "xM0AJXRiit",       // unique nanoId, indexed
  "name": "My Board",
  "password": "$2a$10$...",    // bcrypt hash, optional
  "createdBy": ObjectId,       // ref: users
  "admins": [ObjectId],        // ref: users — board-level admins
  "members": [ObjectId],       // ref: users
  "createdAt": ISODate,
  "updatedAt": ISODate
}
```

### 2. Create a default board for existing data

Run this script in MongoDB shell or a migration script to create a default board and link all existing data:

```javascript
// Connect to your database
// Replace 'lean-coffee' with your MONGODB_DB_NAME value
use lean-coffee;

// 1. Identify the admin users
const carlos = db.users.findOne({ email: "carlos.diaz@improving.com" });
const raul = db.users.findOne({ email: "raul.delgado@improving.com" });

// Verify both exist
if (!carlos) throw new Error("carlos.diaz@improving.com not found in users");
if (!raul) throw new Error("raul.delgado@improving.com not found in users");

// 2. Create default board with both as admins
const allUserIds = db.users.find().map(u => u._id);

const defaultBoard = db.boards.insertOne({
  slug: "default",
  name: "Lean Coffee",
  createdBy: carlos._id,
  admins: [carlos._id, raul._id],
  members: allUserIds,
  createdAt: new Date(),
  updatedAt: new Date()
});

const boardId = defaultBoard.insertedId;

// 3. Add boardId to all existing topics
db.topics.updateMany(
  { boardId: { $exists: false } },
  { $set: { boardId: boardId } }
);

// 4. Add boardId to existing appsettings
db.appsettings.updateMany(
  { boardId: { $exists: false } },
  { $set: { boardId: boardId } }
);

// 5. Add boards array to all users
db.users.updateMany(
  { boards: { $exists: false } },
  { $set: { boards: [boardId] } }
);

// 6. Create indexes
db.boards.createIndex({ slug: 1 }, { unique: true });
db.topics.createIndex({ boardId: 1 });
db.appsettings.createIndex({ boardId: 1 }, { unique: true });
```

### 3. Verify migration

After running the migration script, verify:

```javascript
// All topics should have boardId
db.topics.countDocuments({ boardId: { $exists: false } }); // should be 0

// All users should have boards array
db.users.countDocuments({ boards: { $exists: false } }); // should be 0

// AppSettings should have boardId
db.appsettings.countDocuments({ boardId: { $exists: false } }); // should be 0

// Board should have members
db.boards.findOne({ slug: "default" }).members.length; // should match user count
```

## New Collections Schema Summary

### `boards` (NEW)
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `slug` | String | Yes | Unique nanoId for URL |
| `name` | String | Yes | Board display name |
| `password` | String | No | bcrypt hashed password |
| `createdBy` | ObjectId | Yes | Reference to users |
| `admins` | ObjectId[] | No | Board-level admins (ref: users) |
| `members` | ObjectId[] | No | References to users |
| `createdAt` | Date | Auto | Timestamp |
| `updatedAt` | Date | Auto | Timestamp |

### `topics` (UPDATED)
| Field | Change |
|-------|--------|
| `boardId` | **NEW** — ObjectId, required, indexed, ref: boards |

### `appsettings` (UPDATED)
| Field | Change |
|-------|--------|
| `boardId` | **NEW** — ObjectId, required, unique, indexed, ref: boards |

### `users` (UPDATED)
| Field | Change |
|-------|--------|
| `boards` | **NEW** — ObjectId[], ref: boards |

### `bugreports` (UNCHANGED)
No changes — bug reports remain global.

## API Changes

| Endpoint | Change |
|----------|--------|
| `GET /api/topics` | Now requires `?boardId=` query param |
| `POST /api/topics` | Now requires `boardId` in body |
| `GET /api/topics/history` | Now requires `?boardId=` query param |
| `GET /api/settings` | Now requires `?boardId=` query param |
| `POST /api/settings` | Now requires `boardId` in body |
| `GET /api/users/all` | Optional `?boardId=` to filter by board |
| `POST /api/pusher/event` | Optional `boardId` in body for scoped channels |
| `GET /api/boards` | **NEW** — List boards for user (`?email=`) |
| `POST /api/boards` | **NEW** — Create board |
| `GET /api/boards/[slug]` | **NEW** — Get board by slug |
| `POST /api/boards/[slug]/join` | **NEW** — Join board (with optional password) |
| `POST /api/boards/[slug]/admins` | **NEW** — Add admin to board (admin-only) |
| `DELETE /api/boards/[slug]/admins` | **NEW** — Remove admin from board (admin-only) |

## Rollback Plan

If you need to rollback:

1. Revert to the previous branch/commit
2. The `boardId` fields on existing documents won't cause issues (Mongoose ignores unknown fields)
3. The `boards` collection can be dropped: `db.boards.drop()`
4. Remove `boards` from users: `db.users.updateMany({}, { $unset: { boards: "" } })`
5. Remove `boardId` from topics: `db.topics.updateMany({}, { $unset: { boardId: "" } })`
6. Remove `boardId` from settings: `db.appsettings.updateMany({}, { $unset: { boardId: "" } })`
