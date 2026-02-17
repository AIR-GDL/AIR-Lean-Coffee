import useSWR from 'swr';
import { Topic } from '@/types';
import { fetchTopics } from '@/lib/api';
import { usePusherTopics } from './usePusherTopics';

export function useTopics(boardId?: string) {
  const { data, error, isLoading, mutate } = useSWR<Topic[]>(
    boardId ? `/api/topics?boardId=${boardId}` : null,
    () => fetchTopics(boardId!),
    { revalidateOnFocus: true }
  );

  // Subscribe to Pusher events for real-time updates
  usePusherTopics({
    boardId,
    onTopicCreated: () => mutate(),
    onTopicUpdated: () => mutate(),
    onTopicDeleted: () => mutate(),
    onTopicStatusChanged: () => mutate(),
  });

  return {
    topics: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}
