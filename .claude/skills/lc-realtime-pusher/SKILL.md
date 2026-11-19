---
name: lc-realtime-pusher
description: How real-time updates work in the Lean Coffee app (Pusher channels, events, presence, and hooks) and how to add or change a Pusher event safely. Use when adding an event, subscribing a component to a channel, debugging a missing live update, touching src/lib/pusher-server.ts, src/lib/pusher-client.ts, src/lib/pusher.ts, src/hooks/usePusher*.ts, or src/app/api/pusher/*.
---

# Lean Coffee real-time (Pusher)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

Pusher has three moving parts: a server trigger (from a route or from a client call to a `/api/pusher/*` route), a channel name, and a client subscriber that binds an event name. A live update works only when all three agree on the channel string and the event string. Check all of them before writing code.

## Modules

| File | Role |
| --- | --- |
| `src/lib/pusher-server.ts` | Default export `pusherServer` (`Pusher \| null`), plus `CHANNELS` and `EVENTS`. Null when env vars are missing. Most routes use this. |
| `src/lib/pusher-client.ts` | `getPusherClient()` (returns `null` without env vars), `setPresenceUserInfo`, plus a duplicate `CHANNELS` and `EVENTS`. |
| `src/lib/pusher.ts` | A non-null `Pusher` instance built with `!` env assertions and no null guard. Used by `api/pusher/topics`, `timer`, `users`. |
| `src/context/PusherContext.tsx` | `PusherProvider` and `usePusher()` returning `{ pusher, isConnected, subscribe, unsubscribe }`. Used by the history and bugs hooks. |
| `src/hooks/usePusher.ts` | `usePusher(callbacks)` subscribes `lean-coffee` directly, and `usePresenceChannel` subscribes `presence-lean-coffee`. |
| `src/hooks/usePusherTopics.ts`, `usePusherUsers.ts`, `usePusherTimer.ts`, `usePusherHistory.ts`, `usePusherBugs.ts` | Channel-scoped hooks and `trigger*Event` helpers that POST to `/api/pusher/*`. |

Env vars: server needs `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`. Client needs `NEXT_PUBLIC_PUSHER_KEY` and `NEXT_PUBLIC_PUSHER_CLUSTER`. Missing values never crash the app; real-time stops.

## Channel naming is inconsistent

Read the actual subscribe and trigger strings before assuming an event arrives. As of this writing:

| Channel | Published by | Subscribed by |
| --- | --- | --- |
| `lean-coffee-<boardId>` | `api/topics` POST, PUT, DELETE; `api/pusher/event` when `boardId` is sent | No hook subscribes to it |
| `lean-coffee` (unscoped) | `api/pusher/event` without `boardId`; `Board.tsx` `broadcastEvent`; `api/users/[id]` | `usePusher` (used in `Board.tsx`) |
| `topics-<boardId>` | `triggerTopicEvent` when a `boardId` is passed (only `topic-created` in `Board.tsx`) | `usePusherTopics` via `useTopics(boardId)` |
| `topics` (unscoped) | `triggerTopicEvent` without `boardId` (`topic-updated`, `topic-status-changed` in `Board.tsx`) | Only when `boardId` is absent |
| `users-<roomId>` | `triggerUserEvent` with `roomId`; `Board.tsx` passes `'global'`, so `users-global` | `usePusherUsers` via `useUsers(boardId)` gives `users-<boardId>` |
| `timer` | `triggerTimerEvent` (`timer-started`, `timer-stopped`, `duration-updated`) | Nothing: `usePusherTimer` is never mounted |
| `presence-lean-coffee` | Pusher presence (client subscribe) | `usePresenceChannel` in `[boardSlug]/page.tsx` |
| `history`, `bugs` | `api/pusher/history`, bug routes | `usePusherHistory`, `usePusherBugs` |

Consequences you must know:

- Route-triggered topic events (`TOPIC_CREATED`, `TOPIC_UPDATED`, `TOPIC_DELETED`) go to `lean-coffee-<boardId>`. `usePusher` listens on `lean-coffee`, and `usePusherTopics` listens on `topics-<boardId>`. Neither receives them. Other users only see topic changes when the client sends `triggerTopicEvent`, and most of those land on the unscoped `topics` channel.
- Three `topic-status-changed` calls in `Board.tsx` (around lines 637, 697, 932) omit `boardId`, so they publish to `topics` while board subscribers listen on `topics-<boardId>`.
- User events from `Board.tsx` go to `users-global`, but `useUsers(boardId)` listens on `users-<boardId>`.
- `usePusherTimer` is dead code. Timer events reach nobody.
- Event names used by hooks and `Board.tsx` that are not in `EVENTS` include `topic-status-changed`, `timer-*`, `duration-updated`, `user-joined`, `user-left`, `user-online`, `votes-updated`, `history-updated`. `api/pusher/event` rejects any name not in `EVENTS` with 400.

Before you fix any of this, confirm the current behavior in the running app with two browser sessions. Do not refactor the channel scheme as a side effect of adding one event.

## Server constants and triggers

`pusher-server.ts` and `pusher-client.ts` each define the same `CHANNELS` and `EVENTS` objects. Keep them identical. Server trigger from a route:

```ts
import pusherServer, { CHANNELS, EVENTS } from '@/lib/pusher-server';

const channelName = `${CHANNELS.LEAN_COFFEE}-${boardId}`;
await pusherServer?.trigger(channelName, EVENTS.TOPIC_UPDATED, { topic });
```

The `?.` is required: `pusherServer` is `null` without env vars.

Clients never call Pusher directly. They POST to a route, either `/api/pusher/event` (the `broadcastEvent` helper in `Board.tsx`) or one of the `trigger*Event` helpers in the hooks:

```ts
await fetch('/api/pusher/event', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ eventName: EVENTS.VOTE_CAST, data, boardId }),
});
```

## Client subscriber pattern

`usePusher` in `src/hooks/usePusher.ts` is the reference. Subscribe in an effect, bind through a callbacks ref so the handler sees fresh props, and unbind on cleanup:

```ts
useEffect(() => {
  const pusher = getPusherClient();
  if (!pusher) return;

  const channel = pusher.subscribe(CHANNELS.LEAN_COFFEE);
  channel.bind(EVENTS.TOPIC_UPDATED, () => {
    callbacksRef.current.onTopicUpdated?.();
  });

  return () => {
    channel.unbind_all();
    pusher.unsubscribe(CHANNELS.LEAN_COFFEE);
  };
}, []);
```

## Procedure: add an event

1. Choose the scope. Board-only data uses `lean-coffee-<boardId>` (server) or a `boardId` on `/api/pusher/event`. Global data uses `lean-coffee`.
2. Add the constant to both `EVENTS` objects in `src/lib/pusher-server.ts` and `src/lib/pusher-client.ts`, with the same string.
3. Trigger it from the route (`pusherServer?.trigger`) after the database write succeeds, or from the client through `/api/pusher/event`.
4. In the subscriber, pick the same channel string you triggered on. Subscribe in an effect and unbind in cleanup.
5. Read the subscribe call and the trigger call side by side. Compare the strings character by character, including the `-<boardId>` suffix.
6. Run `bun run lint` and `bun run build`.

## Null-safety

- Server routes that use `pusherServer?.trigger` keep working without env vars.
- `src/lib/pusher.ts` has no guard. Its `!` assertions and direct `pusher.trigger` calls make `api/pusher/topics`, `timer`, and `users` return 500 when env vars are missing. Do not add new routes that import it; import `pusher-server.ts` instead.
- Client hooks return early when `getPusherClient()` is `null`. Keep that guard in any new hook.

## Security notes

- `api/pusher/topics`, `timer`, and `users` accept any `channel`, event, and `data` from any caller. `api/pusher/event` limits the event name to `EVENTS` but accepts any `data` and any `boardId`. `api/pusher/history` fixes the channel and accepts any event and data. None of them check auth or board membership. Treat them as open, do not send sensitive data through them, and flag the gap when you change them.
- `api/pusher/auth` authorizes presence members with an identity from the `X-User-Info` header, which the client controls. Presence data is not proof of identity.
- Do not use any of these channels for data a user should not see. Add a server-side check in the route that triggers the event.

## Verify with two browser tabs

1. Start with `bun run dev` after setting the Pusher variables listed above in `.env.local` (do not print them).
2. Open the same board in two windows. `sessionStorage` is per tab, so log in as two different users, one per window. Use a private window for the second user if needed.
3. In window A, perform the action (create or move a topic, start a timer, cast a vote).
4. Confirm window B updates without a reload. If not, check the browser console for `Pusher env vars missing` and the Pusher Debug Console for the channel and event that fired. A trigger on a channel no hook subscribes to is the bug.
5. Remove the env vars and confirm the page still renders and only real-time stops.
