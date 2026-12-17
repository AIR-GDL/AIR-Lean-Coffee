---
name: lc-api-route
description: Add or change an API route handler in the Lean Coffee Next.js app (src/app/api/). Use when creating a new route.ts, adding a GET/POST/PUT/PATCH/DELETE handler, changing request validation or error responses, adding a client wrapper in src/lib/api.ts, or deciding whether a route should trigger a Pusher event.
---

# Lean Coffee API routes

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

Routes live in `src/app/api/<resource>/route.ts`. Dynamic segments use folders such as `src/app/api/boards/[slug]/route.ts`. Copy the shape of a neighbour before writing a new route: `boards/[slug]/route.ts` (params, 404), `topics/route.ts` (boardId, Pusher), `settings/route.ts` (validation), `boards/[slug]/admins/route.ts` (admin check).

## Handler skeleton

Every handler runs in this order: connect, parse, validate, work, notify, respond. Wrap it in try/catch.

```ts
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    // validate, then do the work
  } catch (error) {
    console.error('Error in POST /api/topics:', error);
    return NextResponse.json({ error: 'Failed to create topic' }, { status: 500 });
  }
}
```

- `await connectDB()` goes first, inside `try`. `bufferCommands` is `false` in `src/lib/mongodb.ts`, so a query made before the connection fails at once.
- Next 16 params are a Promise: type them as `{ params: Promise<{ slug: string }> }` and write `const { slug } = await params;`.

## Validate at the boundary

Validate the body and query string before any database call, with typed checks as `settings/route.ts` does:

```ts
if (
  typeof settingsData.votesPerUser !== 'number' ||
  typeof settingsData.hideArchivedTopics !== 'boolean' ||
  settingsData.votesPerUser < 1 ||
  settingsData.votesPerUser > 10
) {
  return NextResponse.json({ error: 'Invalid settings data' }, { status: 400 });
}
```

- Check `typeof` before string methods. Pick named fields from the body, and never spread it into `create` or `findByIdAndUpdate`. The general update branch in `src/app/api/topics/[id]/route.ts` does that (mass assignment). Do not copy it.

## Scope every query by boardId

Board data is filtered by `boardId`, the board's `_id`, not its slug:

```ts
const topics = await Topic.find({ boardId }).sort({ createdAt: -1 });
```

Resolve a slug with `Board.findOne({ slug })` first, then use `board._id`. A query without `boardId` leaks data across boards.

Known gap: `src/app/api/topics/[id]/route.ts` looks topics up by `_id` only. When you touch it, add the board check (`Topic.findOne({ _id: id, boardId })`).

## Errors and status codes

Return `{ error: string }` with 400 for bad input, 401 for a wrong board password (`join/route.ts`), 403 for a non-admin caller, 404 for a missing board, topic, or user, and 500 with a generic message.

## Identity and admin checks

The caller is the signed-in user from the Better Auth session cookie. Never read identity from headers, query strings or the request body (`X-User-Info`, `X-Requested-By-Email`, `email`, `requestedByEmail` are removed). Resolve the caller with `requireSessionUser(request)` from `src/lib/server/session.ts`, after `await connectDB()`. It returns the app `User` for a verified session, or a 401 response to send back:

```ts
const sessionResult = await requireSessionUser(request);
if (sessionResult.response) {
  return sessionResult.response;
}
const requester = sessionResult.user;

const isAdmin = board.admins.some(
  (id) => id.toString() === requester._id.toString()
);
if (!isAdmin) {
  return NextResponse.json({ error: 'Only board admins can do this' }, { status: 403 });
}
```

Membership and admin rights are always checked in the database for that board. A valid session only proves who the caller is, not what they may do. Board-level actions also apply the board's `allowedEmailDomains` rule where the spec requires it.

## Real-time notification

If other users must see the change, trigger Pusher after the database write. Use the optional-chained instance so the route works without env vars:

```ts
const channelName = `${CHANNELS.LEAN_COFFEE}-${boardId}`;
await pusherServer?.trigger(channelName, EVENTS.TOPIC_CREATED, { topic });
```

Channel names are inconsistent. Read `.claude/skills/lc-realtime-pusher/SKILL.md` before choosing one. Do not trigger for reads.

## Client wrapper in src/lib/api.ts

Components do not call `fetch` directly for API work. Add a wrapper in `src/lib/api.ts`, then call it from a hook in `src/hooks/`:

```ts
export async function createTopic(data: CreateTopicRequest): Promise<Topic> {
  const response = await fetch('/api/topics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create topic');
  }
  return response.json();
}
```

Wrap query values in `encodeURIComponent` (`fetchUserBoards` does; `fetchTopics` does not).

## Checklist

1. Match a neighbour route. `connectDB()` is first in `try`; dynamic routes await `params`.
2. Validate types and required fields before any query (400 on failure).
3. Filter every topic, setting, and member query by `boardId`; allowlist written fields.
4. Admin actions load the board and requester from the database and compare ids (403 on failure).
5. Trigger Pusher only when other users see the change, using `pusherServer?.trigger`.
6. Add the `src/lib/api.ts` wrapper, then run `bun run lint` and `bun run build`. There is no test runner, so verify in the app with `bun run dev`.
