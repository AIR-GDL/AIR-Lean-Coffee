'use client';

import { useState, useEffect } from 'react';
import { User } from '@/types';
import { LoginForm } from '@/components/login-form';
import BoardList from '@/components/BoardList';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedUser = sessionStorage.getItem('lean-coffee-user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('Failed to load user from sessionStorage:', error);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const handleRegister = (newUser: User) => {
    setUser(newUser);
    try {
      sessionStorage.setItem('lean-coffee-user', JSON.stringify(newUser));
    } catch (error) {
      console.error('Failed to save user to sessionStorage:', error);
    }
  };

  const handleLogout = () => {
    setUser(null);
    try {
      sessionStorage.removeItem('lean-coffee-user');
    } catch (error) {
      console.error('Failed to clear sessionStorage:', error);
    }
  };

  if (!isHydrated) {
    return null;
  }

  if (!user) {
    return (
      <div className="bg-muted flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10" style={{ backgroundImage: 'linear-gradient(120deg, rgba(253, 251, 251, 0.7) 0%, rgba(235, 237, 238, 0.7) 100%)'}}>
        <div className="flex w-full max-w-sm flex-col gap-6">
          <LoginForm onRegister={handleRegister} />
        </div>
      </div>
    );
  }

  return <BoardList user={user} onLogout={handleLogout} />;
}
