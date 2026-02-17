import useSWR from 'swr';
import { User } from '@/types';
import { fetchAllUsers } from '@/lib/api';
import { usePusherUsers } from './usePusherUsers';

export function useUsers(boardId?: string) {
  const { data, error, isLoading, mutate } = useSWR<User[]>(
    boardId ? `/api/users/all?boardId=${boardId}` : '/api/users/all',
    () => fetchAllUsers(boardId),
    { revalidateOnFocus: true }
  );

  // Subscribe to Pusher events for real-time updates
  usePusherUsers({
    roomId: boardId || 'global',
    onUserJoined: () => mutate(),
    onUserLeft: () => mutate(),
    onUserUpdated: () => mutate(),
    onVotesUpdated: () => mutate(),
    onUserOnline: () => mutate(),
  });

  return {
    users: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}
