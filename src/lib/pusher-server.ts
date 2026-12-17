import Pusher from 'pusher';
import { boardChannel, type RealtimeEvent } from '@/lib/realtime';

let pusherServer: Pusher | null = null;

if (
  process.env.PUSHER_APP_ID &&
  process.env.PUSHER_KEY &&
  process.env.PUSHER_SECRET &&
  process.env.PUSHER_CLUSTER
) {
  pusherServer = new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
    useTLS: true,
  });
} else {
  console.warn('Pusher server env vars missing. Real-time features disabled.');
}

export default pusherServer;
export { EVENTS, boardChannel, boardPresenceChannel } from '@/lib/realtime';

/**
 * Publishes an event to one or more boards' channels. Never throws: a Pusher
 * outage must not fail the request that already saved the change.
 */
export async function triggerBoardEvent(
  boardIds: string | { toString(): string } | null | undefined | (string | { toString(): string })[],
  event: RealtimeEvent,
  data: unknown,
) {
  if (!pusherServer) return;
  const ids = (Array.isArray(boardIds) ? boardIds : [boardIds]).filter(Boolean).map(String);
  const channels = [...new Set(ids)].map(boardChannel);
  if (channels.length === 0) return;
  try {
    // Pusher accepts at most 100 channels per trigger.
    for (let index = 0; index < channels.length; index += 100) {
      await pusherServer.trigger(channels.slice(index, index + 100), event, data);
    }
  } catch (error) {
    console.error(`Failed to publish ${event}:`, error);
  }
}
