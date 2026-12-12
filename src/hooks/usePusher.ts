'use client';

import { useEffect, useState } from 'react';
import type { PresenceChannel } from 'pusher-js';
import { usePusher as usePusherContext } from '@/context/PusherContext';
import { setPresenceUserInfo } from '@/lib/pusher-client';
import { EVENTS, boardPresenceChannel } from '@/lib/realtime';
import { useBoardChannel } from './useBoardChannel';

interface BoardRealtimeCallbacks {
  onTopicCreated?: () => void;
  onTopicUpdated?: () => void;
  onTopicDeleted?: () => void;
  onDiscussionStarted?: (data: { topicId: string; startTime: number; durationMinutes: number; extraSeconds?: number | null }) => void;
  onDiscussionFinished?: (data: { topicId: string }) => void;
  onTimeAdded?: (data: { topicId: string; additionalSeconds: number; newStartTime: number }) => void;
  onVotingStarted?: (data: { topicId: string; triggeredBy: string; reason: 'timer-expired' | 'finish-early' }) => void;
  onVotingResolved?: (data: { topicId: string; result: 'finish' | 'continue'; resolvedBy: string }) => void;
  onVoteCast?: (data: { topicId: string; voterEmail: string; vote: 'finish' | 'continue' }) => void;
  onDurationChanged?: (data: { durationMinutes: number; changedBy: string }) => void;
  onUserUpdated?: () => void;
  onUserDeleted?: (data: { userId: string }) => void;
}

/** Board events for the board view, all on that board's channel. */
export function usePusher(boardId: string | undefined, callbacks: BoardRealtimeCallbacks) {
  useBoardChannel(boardId, {
    [EVENTS.TOPIC_CREATED]: () => callbacks.onTopicCreated?.(),
    [EVENTS.TOPIC_UPDATED]: () => callbacks.onTopicUpdated?.(),
    [EVENTS.TOPIC_DELETED]: () => callbacks.onTopicDeleted?.(),
    [EVENTS.DISCUSSION_STARTED]: (data) => callbacks.onDiscussionStarted?.(data),
    [EVENTS.DISCUSSION_FINISHED]: (data) => callbacks.onDiscussionFinished?.(data),
    [EVENTS.TIME_ADDED]: (data) => callbacks.onTimeAdded?.(data),
    [EVENTS.VOTING_STARTED]: (data) => callbacks.onVotingStarted?.(data),
    [EVENTS.VOTING_RESOLVED]: (data) => callbacks.onVotingResolved?.(data),
    [EVENTS.VOTE_CAST]: (data) => callbacks.onVoteCast?.(data),
    [EVENTS.DURATION_CHANGED]: (data) => callbacks.onDurationChanged?.(data),
    [EVENTS.USER_UPDATED]: () => callbacks.onUserUpdated?.(),
    [EVENTS.USER_DELETED]: (data) => callbacks.onUserDeleted?.(data),
  });
}

interface PresenceMember {
  id: string;
  info: { name: string };
}

/**
 * Who is online on one board. Pass `boardId` only once the user is a member:
 * the server authorizes the presence channel against board membership.
 */
export function usePresenceChannel(userInfo: { email: string; name: string } | null, boardId: string | undefined) {
  const { subscribe, unsubscribe } = usePusherContext();
  const [onlineUsers, setOnlineUsers] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (!userInfo || !boardId) return;
    // Auth headers read this before the subscription request.
    setPresenceUserInfo(userInfo);

    const channelName = boardPresenceChannel(boardId);
    const channel = subscribe(channelName) as PresenceChannel | null;
    if (!channel) return;

    const handleSubscribed = (members: { each: (callback: (member: PresenceMember) => void) => void }) => {
      const online = new Map<string, string>();
      members.each((member) => online.set(member.id, member.info.name));
      setOnlineUsers(online);
    };
    const handleAdded = (member: PresenceMember) =>
      setOnlineUsers((prev) => new Map(prev).set(member.id, member.info.name));
    const handleRemoved = (member: PresenceMember) =>
      setOnlineUsers((prev) => {
        const next = new Map(prev);
        next.delete(member.id);
        return next;
      });

    channel.bind('pusher:subscription_succeeded', handleSubscribed);
    channel.bind('pusher:member_added', handleAdded);
    channel.bind('pusher:member_removed', handleRemoved);

    return () => {
      channel.unbind('pusher:subscription_succeeded', handleSubscribed);
      channel.unbind('pusher:member_added', handleAdded);
      channel.unbind('pusher:member_removed', handleRemoved);
      unsubscribe(channelName);
      setOnlineUsers(new Map());
    };
  }, [userInfo, boardId, subscribe, unsubscribe]);

  return { onlineUsers };
}
