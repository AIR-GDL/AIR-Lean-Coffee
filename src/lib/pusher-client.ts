import PusherClient from 'pusher-js';

let pusherInstance: PusherClient | null = null;
let currentUserInfo: { email: string; name: string } | null = null;

export function setPresenceUserInfo(info: { email: string; name: string } | null) {
  currentUserInfo = info;
}

export function getPusherClient(): PusherClient | null {
  if (!process.env.NEXT_PUBLIC_PUSHER_KEY || !process.env.NEXT_PUBLIC_PUSHER_CLUSTER) {
    if (!pusherInstance) {
      console.warn('Pusher env vars missing (NEXT_PUBLIC_PUSHER_KEY, NEXT_PUBLIC_PUSHER_CLUSTER). Real-time features disabled.');
    }
    return null;
  }

  if (!pusherInstance) {
    pusherInstance = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
      channelAuthorization: {
        endpoint: '/api/pusher/auth',
        transport: 'ajax',
        headersProvider: () => (currentUserInfo ? { 'X-User-Info': JSON.stringify(currentUserInfo) } : {}),
      },
    });
  }
  return pusherInstance;
}

export { EVENTS, boardChannel, boardPresenceChannel } from '@/lib/realtime';
