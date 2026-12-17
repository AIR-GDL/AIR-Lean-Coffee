'use client';

import { useEffect } from 'react';
import useSWR from 'swr';
import { fetchCurrentUser } from '@/lib/api';
import type { User } from '@/types';

/** SWR key for the signed-in app user. Use it with the global `mutate` after sign-in or sign-out. */
export const CURRENT_USER_KEY = '/api/me';

// Keys written by the old sessionStorage identity bridge. Removed once per page load.
const LEGACY_SESSION_KEYS = ['lean-coffee-user', 'lean-coffee-session'];
let hasClearedLegacyKeys = false;

function clearLegacySessionKeys() {
  if (hasClearedLegacyKeys || typeof window === 'undefined') return;
  hasClearedLegacyKeys = true;
  try {
    LEGACY_SESSION_KEYS.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // sessionStorage can be unavailable; there is nothing to clean up then.
  }
}

/**
 * The signed-in app user, read from the Better Auth session through `/api/me`.
 * `user` is null when signed out (401) and while nothing is known yet.
 */
export function useCurrentUser() {
  const { data, isLoading, mutate } = useSWR<User | null>(CURRENT_USER_KEY, fetchCurrentUser, {
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  });

  useEffect(() => {
    clearLegacySessionKeys();
  }, []);

  return {
    user: data ?? null,
    isLoading,
    mutate,
  };
}
