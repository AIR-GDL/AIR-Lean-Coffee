import useSWR from 'swr';
import { Topic } from '@/types';
import { fetchTopics } from '@/lib/api';
import { EVENTS } from '@/lib/realtime';
import { useBoardChannel } from './useBoardChannel';

export function useTopics(boardId?: string) {
  const { data, error, isLoading, mutate } = useSWR<Topic[]>(
    boardId ? `/api/topics?boardId=${boardId}` : null,
    () => fetchTopics(boardId!),
    { revalidateOnFocus: true }
  );

  // Subscribe to Pusher events for real-time updates
  useBoardChannel(boardId, {
    [EVENTS.TOPIC_CREATED]: () => mutate(),
    [EVENTS.TOPIC_UPDATED]: () => mutate(),
    [EVENTS.TOPIC_DELETED]: () => mutate(),
    [EVENTS.DISCUSSION_STARTED]: () => mutate(),
    [EVENTS.DISCUSSION_FINISHED]: () => mutate(),
  });

  return {
    topics: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}
