# Proposal

## Why

Real-time updates are split across six channel schemes and most of them are not scoped to a board:

- The board subscribes to the global `lean-coffee` channel, while the topic and vote routes publish to `lean-coffee-<boardId>`, so server events never reach the board and client events from one board reach every other board.
- Participants use `users-global`, and presence uses one `presence-lean-coffee` channel, so "online" counts people on other boards.
- `/api/pusher/topics`, `/api/pusher/users` and `/api/pusher/timer` publish any event to any channel the client names.
- Added discussion time only lives in client memory. A reload during extra time shows the topic as expired, and the first round's time is lost from `totalTimeDiscussed`.
- Role changes publish to the global channel, and wiki edits are not real time.

## What Changes

- One public channel per board, `lean-coffee-<boardId>`, carries every board event, and one presence channel per board, `presence-lean-coffee-<boardId>`, carries who is online. Channel names and event names live in one shared module used by server and client.
- `POST /api/pusher/event` becomes the only client-triggered endpoint. It requires a board id, checks in the database that the requester is a member of that board, accepts only an allow-list of client events, caps the payload size, and publishes only to that board's channel.
- `/api/pusher/topics`, `/api/pusher/users`, `/api/pusher/timer` and `src/lib/pusher.ts` are removed. Redundant client-side echoes of events the server already publishes are removed.
- Server routes publish through one helper that never fails the request when Pusher is down. A user update publishes to every board the user belongs to.
- Presence authorization checks that the board exists and the user is a member.
- Adding time persists the new start time and duration on the topic and adds the finished round to `totalTimeDiscussed`.
- The wiki publishes `wiki-updated` and the wiki view reloads on it.
- The Pusher context reference-counts subscriptions so several hooks can share a board channel, and hooks unbind only their own handlers.

Out of scope: private channels with signed membership (identity is still client-side), and the legacy global `/bugs` and `/history` pages, which keep their channels but accept only their own event names.

## Capabilities

### New Capabilities

- `board-realtime`: Real-time events scoped to a board, with validated client publishing and persisted extra time.
