import { useCallback, useSyncExternalStore } from 'react';

// Remembers the last role this browser saw for a user, so a promotion to
// admin is announced once: live while online, or on the next visit.

type KnownRole = 'admin' | 'user';

const STORAGE_PREFIX = 'lean-coffee-known-role:';
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function storageKey(email: string) {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

export function readLastKnownRole(email?: string | null): KnownRole | null {
  if (!email || typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(storageKey(email));
    return value === 'admin' || value === 'user' ? value : null;
  } catch {
    return null;
  }
}

export function writeLastKnownRole(email: string, role: KnownRole) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(email), role);
    notify();
  } catch {
    // Storage can be unavailable (private mode); the announcement is optional.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useLastKnownRole(email?: string | null): KnownRole | null {
  const getSnapshot = useCallback(() => readLastKnownRole(email), [email]);
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
