import type { RealtimeEvent } from '@/lib/realtime';

/**
 * Publishes a client event to a board through `POST /api/pusher/event`, which
 * checks board membership from the session cookie. Fire and forget: failures
 * are logged, not thrown.
 */
export async function broadcastBoardEvent(
  boardId: string | undefined,
  eventName: RealtimeEvent,
  data: Record<string, unknown>,
) {
  if (!boardId) return;
  try {
    await fetch('/api/pusher/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName, data, boardId }),
    });
  } catch (error) {
    console.error(`Failed to broadcast ${eventName}:`, error);
  }
}

/** Same as broadcastBoardEvent, but survives page unload. The session cookie rides along with the beacon. */
export function beaconBoardEvent(
  boardId: string | undefined,
  eventName: RealtimeEvent,
  data: Record<string, unknown>,
) {
  if (!boardId) return;
  const body = JSON.stringify({ eventName, data, boardId });
  if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
    navigator.sendBeacon('/api/pusher/event', new Blob([body], { type: 'application/json' }));
    return;
  }
  void broadcastBoardEvent(boardId, eventName, data);
}
