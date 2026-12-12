'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppSidebar, type AppView } from '@/components/AppSidebar';
import { CommandMenu } from '@/components/CommandMenu';
import { FeedbackDialog } from '@/components/FeedbackDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { SidebarProvider } from '@/components/ui/sidebar';
import { WrappedExperience } from '@/components/wrapped/WrappedExperience';
import { OPEN_WRAPPED_EVENT } from '@/lib/wrappedEvents';
import { fetchUserBoards } from '@/lib/api';
import { Board, User } from '@/types';

interface AppShellContextValue {
  isAdmin: boolean;
  openCommandMenu: () => void;
  openFeedback: () => void;
  openSettings: () => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

interface AppShellProps {
  user: User;
  onLogout: () => void;
  /** Boards for the switcher and the command menu. When omitted, the shell loads them. */
  boards?: Board[];
  boardSlug?: string;
  boardName?: string;
  currentView?: AppView;
  onNavigate?: (view: AppView) => void;
  onCreateBoard?: () => void;
  /** Rendered after the main content, inside the sidebar provider (for example a right sidebar). */
  aside?: React.ReactNode;
  /** The main content, usually a `SidebarInset`. */
  children: React.ReactNode;
}

export function AppShell({
  user,
  onLogout,
  boards,
  boardSlug,
  boardName,
  currentView,
  onNavigate,
  onCreateBoard,
  aside,
  children,
}: AppShellProps) {
  const [fetchedBoards, setFetchedBoards] = useState<Board[]>([]);
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);
  const shouldFetchBoards = boards === undefined;
  const isAdmin = Boolean(user.roles?.includes('admin'));
  const shellBoards = boards ?? fetchedBoards;

  useEffect(() => {
    if (!shouldFetchBoards) return;
    fetchUserBoards(user.email)
      .then(setFetchedBoards)
      .catch((error) => console.error('Failed to load boards for the app shell:', error));
  }, [shouldFetchBoards, user.email]);

  useEffect(() => {
    if (!boardSlug) return;
    const handleOpenWrapped = () => setIsWrappedOpen(true);
    window.addEventListener(OPEN_WRAPPED_EVENT, handleOpenWrapped);
    return () => window.removeEventListener(OPEN_WRAPPED_EVENT, handleOpenWrapped);
  }, [boardSlug]);

  const closeWrapped = useCallback(() => setIsWrappedOpen(false), []);
  const openCommandMenu = useCallback(() => setIsCommandMenuOpen(true), []);
  const openFeedback = useCallback(() => setIsFeedbackOpen(true), []);
  const openSettings = useCallback(() => {
    if (isAdmin) setIsSettingsOpen(true);
  }, [isAdmin]);

  const contextValue = useMemo(
    () => ({ isAdmin, openCommandMenu, openFeedback, openSettings }),
    [isAdmin, openCommandMenu, openFeedback, openSettings],
  );

  return (
    <AppShellContext.Provider value={contextValue}>
      <SidebarProvider>
        <AppSidebar
          user={user}
          onLogout={onLogout}
          boards={shellBoards}
          boardSlug={boardSlug}
          boardName={boardName}
          currentView={currentView}
          onNavigate={onNavigate}
          onCreateBoard={onCreateBoard}
          onSendFeedback={openFeedback}
          onOpenSettings={isAdmin ? openSettings : undefined}
        />
        {children}
        {aside}
        <CommandMenu
          open={isCommandMenuOpen}
          onOpenChange={setIsCommandMenuOpen}
          boards={shellBoards}
          boardSlug={boardSlug}
          onNavigate={onNavigate}
          onCreateBoard={onCreateBoard}
          onSendFeedback={openFeedback}
          onOpenSettings={isAdmin ? openSettings : undefined}
          onLogout={onLogout}
        />
      </SidebarProvider>
      <FeedbackDialog open={isFeedbackOpen} onOpenChange={setIsFeedbackOpen} user={user} />
      {boardSlug && (
        <WrappedExperience
          open={isWrappedOpen}
          onClose={closeWrapped}
          boardSlug={boardSlug}
          boardName={boardName}
          userEmail={user.email}
        />
      )}
      {isAdmin && (
        <SettingsDialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen} user={user} />
      )}
    </AppShellContext.Provider>
  );
}

export function useAppShell() {
  const context = useContext(AppShellContext);
  if (!context) {
    throw new Error('useAppShell must be used within an AppShell');
  }
  return context;
}
