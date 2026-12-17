'use client';

import { createAuthClient } from 'better-auth/react';

const getBaseUrl = (): string | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.location.origin;
};

export const authClient = createAuthClient({
  baseURL: getBaseUrl(),
});

export const { signIn, signUp, signOut, useSession } = authClient;
