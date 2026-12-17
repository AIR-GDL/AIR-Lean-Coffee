/**
 * Real-time channel and event names, shared by the server and the client so
 * they cannot drift apart. Every board event travels on that board's channel.
 */

export const boardChannel = (boardId: string) => `lean-coffee-${boardId}`;
export const boardPresenceChannel = (boardId: string) => `presence-lean-coffee-${boardId}`;

export const EVENTS = {
  // Topics
  TOPIC_CREATED: 'topic-created',
  TOPIC_UPDATED: 'topic-updated',
  TOPIC_DELETED: 'topic-deleted',
  // Discussion and timer
  DISCUSSION_STARTED: 'discussion-started',
  DISCUSSION_FINISHED: 'discussion-finished',
  TIME_ADDED: 'time-added',
  DURATION_CHANGED: 'duration-changed',
  // End-of-time vote
  VOTING_STARTED: 'voting-started',
  VOTING_RESOLVED: 'voting-resolved',
  VOTE_CAST: 'vote-cast',
  // Participants
  USER_JOINED: 'user-joined',
  USER_LEFT: 'user-left',
  USER_UPDATED: 'user-updated',
  USER_DELETED: 'user-deleted',
  // Wiki
  WIKI_UPDATED: 'wiki-updated',
  // Board settings
  BOARD_UPDATED: 'board-updated',
} as const;

export type RealtimeEvent = (typeof EVENTS)[keyof typeof EVENTS];

/**
 * Events a client may publish through `POST /api/pusher/event`. Everything that
 * changes stored data is published by the server route that made the change.
 */
export const CLIENT_EVENTS: readonly RealtimeEvent[] = [
  EVENTS.TIME_ADDED,
  EVENTS.DURATION_CHANGED,
  EVENTS.VOTING_STARTED,
  EVENTS.VOTING_RESOLVED,
  EVENTS.VOTE_CAST,
  EVENTS.USER_JOINED,
  EVENTS.USER_LEFT,
];

/** Pusher rejects messages over 10 KB. */
export const MAX_CLIENT_EVENT_BYTES = 8_000;
