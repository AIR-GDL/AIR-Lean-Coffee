import type { RealtimeEvent } from '@/lib/realtime';

/**
 * Publishes a client event to a board through `POST /api/pusher/event`, which
 * checks board membership. Fire and forget: failures are logged, not thrown.
 */
export async function broadcastBoardEvent(
  boardId: string | undefined,
  eventName: RealtimeEvent,
  data: Record<string, unknown>,
  requestedByEmail: string | undefined,
) {
  if (!boardId || !requestedByEmail) return;
  try {
    await fetch('/api/pusher/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-By-Email': requestedByEmail },
      body: JSON.stringify({ eventName, data, boardId }),
    });
  } catch (error) {
    console.error(`Failed to broadcast ${eventName}:`, error);
  }
}

/** Same as broadcastBoardEvent, but survives page unload (no custom headers). */
export function beaconBoardEvent(
  boardId: string | undefined,
  eventName: RealtimeEvent,
  data: Record<string, unknown>,
  requestedByEmail: string | undefined,
) {
  if (!boardId || !requestedByEmail) return;
  const body = JSON.stringify({ eventName, data, boardId, requestedByEmail });
  if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
    navigator.sendBeacon('/api/pusher/event', new Blob([body], { type: 'application/json' }));
    return;
  }
  void broadcastBoardEvent(boardId, eventName, data, requestedByEmail);
}
