---
name: lc-realtime-pusher
description: How real-time updates work in the Lean Coffee app (per-board Pusher channels, events, presence, and hooks) and how to add or change an event safely. Use when adding an event, subscribing a component to a channel, debugging a missing live update, touching src/lib/realtime.ts, src/lib/realtimeClient.ts, src/lib/pusher-server.ts, src/lib/pusher-client.ts, src/hooks/useBoardChannel.ts, src/hooks/usePusher*.ts, src/context/PusherContext.tsx, or src/app/api/pusher/*.
---

# Lean Coffee real-time (Pusher)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

Every board event travels on that board's channel. There is one place for channel and event names, one server helper to publish, one client route to publish, and one hook to listen.

## Modules

| File | Role |
| --- | --- |
| `src/lib/realtime.ts` | The only source of names: `boardChannel(boardId)` → `lean-coffee-<boardId>`, `boardPresenceChannel(boardId)` → `presence-lean-coffee-<boardId>`, `EVENTS`, `CLIENT_EVENTS` (what clients may publish), `MAX_CLIENT_EVENT_BYTES`. Server and client both import it. |
| `src/lib/pusher-server.ts` | The server `Pusher` instance (`null` without env vars) and `triggerBoardEvent(boardIds, event, data)`, which publishes to one or many boards and never throws. |
| `src/lib/pusher-client.ts` | The browser `PusherClient` singleton and presence auth headers. |
| `src/lib/realtimeClient.ts` | `broadcastBoardEvent` (fetch with the session cookie, same origin) and `beaconBoardEvent` (survives unload, also session-based). Neither sends an identity field. |
| `src/app/api/pusher/event/route.ts` | The only client publish route. Resolves the caller with `requireSessionUser` (401 without a session), requires a valid `boardId`, a caller who is a board member (checked in the database), an event in `CLIENT_EVENTS`, and a small payload. Ignores any identity sent by the client. |
| `src/app/api/pusher/auth/route.ts` | Authorizes only `presence-lean-coffee-<boardId>`. Returns 401 without a session and 403 for a board the session user does not belong to. |
| `src/context/PusherContext.tsx` | `subscribe`/`unsubscribe`, reference-counted so several hooks can share a channel. |
| `src/hooks/useBoardChannel.ts` | `useBoardChannel(boardId, { [EVENTS.X]: handler })`. Binds and unbinds only its own handlers. |
| `src/hooks/usePusher.ts` | `usePusher(boardId, callbacks)` for the board view and `usePresenceChannel(userInfo, boardId)`. |
| `api/pusher/bugs`, `api/pusher/history` | Legacy global channels for the old `/bugs` and `/history` pages, limited to their own event names. |

## Who publishes what

- Anything that changes stored data is published by the route that made the change, after the write: topics (`topic-*`, `discussion-*`), votes (`topic-updated`, `user-updated`), users (`user-updated`/`user-deleted` to every board the user belongs to), wiki (`wiki-updated`).
- Clients publish only coordination events that are not stored: `time-added`, `duration-changed`, `voting-*`, `vote-cast`, `user-joined`, `user-left`.
- Do not echo from the client an event the server already publishes.

## Procedure: add an event

1. Add it to `EVENTS` in `src/lib/realtime.ts`. If a client must publish it, also add it to `CLIENT_EVENTS`, and only when there is no stored change behind it.
2. Server: call `await triggerBoardEvent(boardId, EVENTS.X, { ...ids })` after the write. Send ids, not whole documents; subscribers refetch.
3. Client publish: `broadcastBoardEvent(boardId, EVENTS.X, data, user.email)`.
4. Listen: `useBoardChannel(boardId, { [EVENTS.X]: () => mutate() })`.
5. Run `bunx tsc --noEmit`, `bun run lint` and `bun run build`.

## Security notes

- Board channels are public channels named by board id; anyone with the id can listen. Do not send data that members of the board should not see, and prefer ids over documents.
- Identity comes from the Better Auth session cookie on every publish and presence request. The client never sends `X-User-Info`, `X-Requested-By-Email` or an email in the body, so the server ignores any such field. Membership is checked in the database for the session user. Board channels stay public, so anyone who knows a board id can listen. Moving to private channels with signed auth is the next step if that matters.

## Verify with two browser tabs

1. Open the same board in two tabs, signed in as two different users (the session cookie is shared by the browser, so use two browser profiles or one private window for the second user).
2. Act in tab A (create or move a topic, start a timer, vote) and confirm tab B updates without a reload.
3. With two boards, confirm an action on one board does not reach the other.
4. Remove the Pusher env vars and confirm the app still works without live updates.
