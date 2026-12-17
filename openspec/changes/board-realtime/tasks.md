## 1. Channels and server

- [x] 1.1 Shared channel and event module; server publish helper.
- [x] 1.2 Validate and scope `POST /api/pusher/event`; remove the open publish routes and `src/lib/pusher.ts`.
- [x] 1.3 Scope topic, user and wiki routes; per-board presence auth.

## 2. Client

- [x] 2.1 Reference-counted subscriptions and a `useBoardChannel` hook.
- [x] 2.2 Board, topics, users, presence and wiki use the board channel; remove redundant echoes.
- [x] 2.3 Persist added time on the topic.

## 3. Verify

- [x] 3.1 tsc, lint at baseline, build, API error paths, and two tabs on two boards.
