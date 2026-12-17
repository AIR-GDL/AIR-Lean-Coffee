'use client';

import { mutate } from 'swr';
import { SignInForm } from '@/components/auth/SignInForm';
import BoardList from '@/components/BoardList';
import { signOut } from '@/lib/auth-client';
import { CURRENT_USER_KEY, useCurrentUser } from '@/hooks/useCurrentUser';

export default function Home() {
  const { user, isLoading } = useCurrentUser();

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Failed to sign out:', error);
    }
    await mutate(CURRENT_USER_KEY, null);
  };

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <SignInForm />;
  }

  return <BoardList user={user} onLogout={handleLogout} />;
}
