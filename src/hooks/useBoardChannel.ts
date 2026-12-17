'use client';

import { useEffect, useRef } from 'react';
import { usePusher } from '@/context/PusherContext';
import { boardChannel, type RealtimeEvent } from '@/lib/realtime';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BoardEventHandlers = Partial<Record<RealtimeEvent, (data: any) => void>>;

/**
 * Listens to events on a board's channel. Handlers can change on every render;
 * only the set of event names and the board decide when to rebind. Unbinds only
 * its own handlers, so several hooks can share the same channel.
 */
export function useBoardChannel(boardId: string | undefined, handlers: BoardEventHandlers) {
  const { subscribe, unsubscribe } = usePusher();
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const eventKey = Object.keys(handlers).sort().join('|');

  useEffect(() => {
    if (!boardId) return;
    const channelName = boardChannel(boardId);
    const channel = subscribe(channelName);
    if (!channel) return;

    const bound = (eventKey ? eventKey.split('|') : []).map((event) => {
      const listener = (data: unknown) => handlersRef.current[event as RealtimeEvent]?.(data);
      channel.bind(event, listener);
      return [event, listener] as const;
    });

    return () => {
      bound.forEach(([event, listener]) => channel.unbind(event, listener));
      unsubscribe(channelName);
    };
  }, [boardId, eventKey, subscribe, unsubscribe]);
}
