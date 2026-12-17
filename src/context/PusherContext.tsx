'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { getPusherClient } from '@/lib/pusher-client';
import type PusherClient from 'pusher-js';
import type { Channel } from 'pusher-js';

interface PusherContextType {
  pusher: PusherClient | null;
  isConnected: boolean;
  subscribe: (channelName: string) => Channel | null;
  unsubscribe: (channelName: string) => void;
}

const PusherContext = createContext<PusherContextType | undefined>(undefined);

export function PusherProvider({ children }: { children: React.ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const channelsRef = useRef<Map<string, Channel>>(new Map());

  const pusherClient = getPusherClient();

  useEffect(() => {
    if (!pusherClient) return;

    const handleConnected = () => setIsConnected(true);
    const handleDisconnected = () => setIsConnected(false);

    pusherClient.connection.bind('connected', handleConnected);
    pusherClient.connection.bind('disconnected', handleDisconnected);

    // Unbind only our own handlers. Calling unbind('connected') without a
    // callback also removes pusher-js's internal handler that subscribes every
    // channel on connect, which silently left all channels unsubscribed.
    return () => {
      pusherClient.connection.unbind('connected', handleConnected);
      pusherClient.connection.unbind('disconnected', handleDisconnected);
    };
  }, [pusherClient]);

  // Several hooks can share one channel (a board's channel), so subscriptions
  // are reference-counted and the channel is left only when the last one goes.
  const refCountsRef = useRef<Map<string, number>>(new Map());

  const subscribe = useCallback((channelName: string): Channel | null => {
    if (!pusherClient) return null;
    const counts = refCountsRef.current;
    counts.set(channelName, (counts.get(channelName) ?? 0) + 1);

    const existing = channelsRef.current.get(channelName);
    if (existing) return existing;
    const channel = pusherClient.subscribe(channelName);
    channelsRef.current.set(channelName, channel);
    return channel;
  }, [pusherClient]);

  const unsubscribe = useCallback((channelName: string) => {
    if (!pusherClient) return;
    const counts = refCountsRef.current;
    const remaining = (counts.get(channelName) ?? 0) - 1;
    if (remaining > 0) {
      counts.set(channelName, remaining);
      return;
    }
    counts.delete(channelName);
    if (channelsRef.current.has(channelName)) {
      pusherClient.unsubscribe(channelName);
      channelsRef.current.delete(channelName);
    }
  }, [pusherClient]);

  const contextValue = useMemo(() => ({
    pusher: pusherClient,
    isConnected,
    subscribe,
    unsubscribe,
  }), [pusherClient, isConnected, subscribe, unsubscribe]);

  return (
    <PusherContext.Provider value={contextValue}>
      {children}
    </PusherContext.Provider>
  );
}

export function usePusher() {
  const context = useContext(PusherContext);
  if (!context) {
    throw new Error('usePusher must be used within a PusherProvider');
  }
  return context;
}
