import useSWR from 'swr';
import { User } from '@/types';
import { fetchAllUsers } from '@/lib/api';
import { EVENTS } from '@/lib/realtime';
import { useBoardChannel } from './useBoardChannel';

export function useUsers(boardId?: string) {
  const { data, error, isLoading, mutate } = useSWR<User[]>(
    boardId ? `/api/users/all?boardId=${boardId}` : '/api/users/all',
    () => fetchAllUsers(boardId),
    { revalidateOnFocus: true }
  );

  // Subscribe to Pusher events for real-time updates
  useBoardChannel(boardId, {
    [EVENTS.USER_JOINED]: () => mutate(),
    [EVENTS.USER_LEFT]: () => mutate(),
    [EVENTS.USER_UPDATED]: () => mutate(),
    [EVENTS.USER_DELETED]: () => mutate(),
  });

  return {
    users: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}
