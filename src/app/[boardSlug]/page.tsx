'use client';

import { recordBoardVisit } from '@/lib/boardUsage';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { User, Board } from '@/types';
import { LoginForm } from '@/components/login-form';
import BoardComponent from '@/components/Board';
import HistoryView from '@/components/HistoryView';
import BugsView from '@/components/BugsView';
import ReportsView from '@/components/ReportsView';
import WikiView from '@/components/WikiView';
import ChangelogView from '@/components/ChangelogView';
import { SidebarInset } from '@/components/ui/sidebar';
import { AppShell } from '@/components/AppShell';
import { AppSidebarRight } from '@/components/app-sidebar-right';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useUsers } from '@/hooks/useUsers';
import { usePresenceChannel } from '@/hooks/usePusher';
import { EVENTS, type RealtimeEvent } from '@/lib/realtime';
import { broadcastBoardEvent } from '@/lib/realtimeClient';
import { updateUserRole, updateUserName, fetchBoardBySlug, joinBoard } from '@/lib/api';
import { toast } from '@/lib/toast';
import JoinBoardDialog from '@/components/JoinBoardDialog';
import { AdminWelcomeDialog } from '@/components/AdminWelcomeDialog';
import { useLastKnownRole, writeLastKnownRole } from '@/lib/adminAnnouncement';

type ViewType = 'board' | 'history' | 'wiki' | 'bugs' | 'reports' | 'changelog';

interface TimerSettings {
  durationMinutes: number;
  isRunning: boolean;
  startTime: number | null;
  remainingSeconds: number | null;
  currentTopicId: string | null;
  isPaused: boolean;
  pausedRemainingSeconds: number | null;
}

export default function BoardPage() {
  const params = useParams();
  const router = useRouter();
  const boardSlug = params.boardSlug as string;

  const [user, setUser] = useState<User | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isBoardLoading, setIsBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [selectedParticipants, setSelectedParticipants] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [showDeleteParticipantsModal, setShowDeleteParticipantsModal] = useState(false);
  const [currentView, setCurrentView] = useState<ViewType>('board');
  const [bugFilters, setBugFilters] = useState({ severity: [] as string[], status: [] as string[], searchQuery: '' });

  const [timerSettings, setTimerSettings] = useLocalStorage<TimerSettings>(`lean-coffee-timer-${boardSlug}`, {
    durationMinutes: 5,
    isRunning: false,
    startTime: null,
    remainingSeconds: null,
    currentTopicId: null,
    isPaused: false,
    pausedRemainingSeconds: null,
  });

  const { users, mutate: mutateUsers } = useUsers(board?._id);

  const presenceInfo = useMemo(() => {
    if (!user) return null;
    return { email: user.email, name: user.name };
  }, [user]);
  // Presence is authorized against membership, so join first.
  const presenceBoardId = user && board?.members?.includes(user._id) ? board._id : undefined;
  const { onlineUsers } = usePresenceChannel(presenceInfo, presenceBoardId);

  // Load user from session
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

  // Load board data
  useEffect(() => {
    const loadBoard = async () => {
      try {
        const boardData = await fetchBoardBySlug(boardSlug);
        setBoard(boardData);
        recordBoardVisit(boardSlug);
      } catch {
        setBoardError('Board not found');
      } finally {
        setIsBoardLoading(false);
      }
    };
    loadBoard();
  }, [boardSlug]);

  // Derive membership status
  const isMember = !!(user && board && board.members?.includes(user._id));
  const needsPassword = !!(user && board && !isMember && board.hasPassword);

  // Auto-join board after login if user is not a member
  useEffect(() => {
    if (!user || !board) return;
    if (board.members?.includes(user._id)) return;

    if (board.hasPassword) {
      setShowJoinDialog(true);
    } else {
      setIsJoining(true);
      handleJoinBoard().finally(() => setIsJoining(false));
    }
  }, [user, board]);

  const handleJoinBoard = async (password?: string) => {
    if (!user || !board) return;
    setIsJoining(true);
    try {
      const updatedBoard = await joinBoard(boardSlug, {
        userEmail: user.email,
        password,
      });
      setBoard(updatedBoard);
      setShowJoinDialog(false);
    } catch (error) {
      if (error instanceof Error && error.message === 'PASSWORD_REQUIRED') {
        setShowJoinDialog(true);
      } else {
        throw error;
      }
    } finally {
      setIsJoining(false);
    }
  };

  const handleRegister = async (newUser: User) => {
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
    router.push('/');
  };

  const durationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const broadcastEvent = useCallback(
    (eventName: RealtimeEvent, data: Record<string, unknown>) => broadcastBoardEvent(board?._id, eventName, data, user?.email),
    [board?._id, user?.email],
  );

  const handleTimerChange = useCallback((minutes: number) => {
    setTimerSettings((prev) => ({ ...prev, durationMinutes: minutes }));

    if (durationDebounceRef.current) {
      clearTimeout(durationDebounceRef.current);
    }
    durationDebounceRef.current = setTimeout(() => {
      broadcastEvent(EVENTS.DURATION_CHANGED, {
        durationMinutes: minutes,
        changedBy: user?.email || '',
      });
    }, 500);
  }, [user?.email, broadcastEvent, setTimerSettings]);

  const handleRequestDeleteParticipant = (userId: string) => {
    setSelectedParticipants(new Set([userId]));
    setShowDeleteParticipantsModal(true);
  };

  const handleRoleChange = useCallback(async (userId: string, newRole: 'admin' | 'user') => {
    try {
      const roles = newRole === 'admin' ? ['admin'] : ['user'];
      if (!user) return;
      const updatedUser = await updateUserRole(userId, roles, user.email);
      await mutateUsers();
      if (user && updatedUser.email === user.email) {
        const newUser = { ...user, roles: updatedUser.roles };
        setUser(newUser);
        sessionStorage.setItem('lean-coffee-user', JSON.stringify(newUser));
      }
      toast.success(newRole === 'admin' ? `${updatedUser.name} is now an admin` : `${updatedUser.name} is no longer an admin`);
    } catch (error) {
      console.error('Failed to update user role:', error);
      toast.error(error instanceof Error ? error.message : 'Could not change the role');
    }
  }, [user, mutateUsers]);

  const handleRenameParticipant = useCallback(async (userId: string, name: string) => {
    if (!user) return false;
    try {
      const updatedUser = await updateUserName(userId, name, user.email);
      await mutateUsers();
      if (updatedUser.email === user.email) {
        const newUser = { ...user, name: updatedUser.name };
        setUser(newUser);
        sessionStorage.setItem('lean-coffee-user', JSON.stringify(newUser));
      }
      toast.success('Name updated');
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the name');
      return false;
    }
  }, [user, mutateUsers]);

  // The signed-in user's record from the board's participant list. Its roles
  // win over the copy in sessionStorage, so a promotion made by someone else
  // takes effect without signing in again.
  const selfRecord = useMemo(
    () => (user ? users.find((u) => u.email.toLowerCase() === user.email.toLowerCase()) : undefined),
    [users, user],
  );
  // Key on the roles' content, not the record, so the merged user keeps its
  // identity across participant refreshes and only changes on a real change.
  const selfRolesKey = selfRecord?.roles ? JSON.stringify(selfRecord.roles) : null;
  const sessionUser = useMemo<User | null>(() => {
    if (!user || selfRolesKey === null || selfRolesKey === JSON.stringify(user.roles)) return user;
    return { ...user, roles: JSON.parse(selfRolesKey) as string[] };
  }, [user, selfRolesKey]);
  const isSelfAdmin = Boolean(sessionUser?.roles?.includes('admin'));
  const lastKnownRole = useLastKnownRole(user?.email);
  const isAdminWelcomeOpen = Boolean(selfRecord) && isSelfAdmin && lastKnownRole === 'user';

  useEffect(() => {
    if (!user || !selfRecord) return;
    const currentRole = isSelfAdmin ? 'admin' : 'user';
    // A pending promotion stays 'user' until the announcement is dismissed.
    if (lastKnownRole === null || currentRole === 'user') {
      writeLastKnownRole(user.email, currentRole);
    }
    if (sessionUser && JSON.stringify(sessionUser.roles) !== JSON.stringify(user.roles)) {
      try {
        sessionStorage.setItem('lean-coffee-user', JSON.stringify(sessionUser));
      } catch {
        // sessionStorage can be unavailable; the in-memory roles still apply.
      }
    }
  }, [user, selfRecord, isSelfAdmin, lastKnownRole, sessionUser]);

  const handleCloseAdminWelcome = useCallback(() => {
    if (user) writeLastKnownRole(user.email, 'admin');
  }, [user]);

  if (!isHydrated || isBoardLoading) {
    return null;
  }

  if (boardError) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Board Not Found</h1>
        <p className="text-muted-foreground">The board you&apos;re looking for doesn&apos;t exist.</p>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Go Home
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="flex w-full max-w-4xl flex-col gap-6">
          <LoginForm onRegister={handleRegister} boardSlug={boardSlug} boardName={board?.name} />
        </div>
      </div>
    );
  }

  // Gate: user must be a confirmed member before seeing the board
  if (!isMember) {
    return (
      <>
        {(needsPassword || showJoinDialog) && board && (
          <JoinBoardDialog
            boardName={board.name}
            onJoin={handleJoinBoard}
            onCancel={() => router.push('/')}
          />
        )}
        {isJoining && (
          <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
            <p className="text-muted-foreground">Joining board...</p>
          </div>
        )}
        {!isJoining && !needsPassword && !showJoinDialog && (
          <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
            <p className="text-muted-foreground">Preparing board...</p>
          </div>
        )}
      </>
    );
  }

  return (
      <AppShell
        user={sessionUser ?? user}
        onLogout={handleLogout}
        boardSlug={boardSlug}
        boardName={board?.name}
        currentView={currentView}
        onNavigate={setCurrentView}
        aside={
          <AppSidebarRight
          user={sessionUser ?? user}
          timerSettings={timerSettings}
          onTimerChange={handleTimerChange}
          participants={users}
          onRequestDeleteParticipant={handleRequestDeleteParticipant}
          onlineUsers={onlineUsers}
          onRoleChange={handleRoleChange}
          onRenameParticipant={handleRenameParticipant}
          currentView={currentView}
          bugFilters={bugFilters}
          onBugFiltersChange={setBugFilters}
          />
        }
      >
        <SidebarInset className="flex flex-col h-svh overflow-hidden">
          {currentView === 'board' && (
            <BoardComponent
              user={sessionUser ?? user}
              boardId={board?._id}
              boardName={board?.name}
              onLogout={handleLogout}
              timerSettings={timerSettings}
              setTimerSettings={setTimerSettings}
              setUser={setUser}
              selectedParticipants={selectedParticipants}
              setSelectedParticipants={setSelectedParticipants}
              isSelectMode={isSelectMode}
              setIsSelectMode={setIsSelectMode}
              showDeleteParticipantsModal={showDeleteParticipantsModal}
              setShowDeleteParticipantsModal={setShowDeleteParticipantsModal}
            />
          )}
          {currentView === 'history' && <HistoryView boardId={board?._id} />}
          {currentView === 'wiki' && <WikiView boardSlug={boardSlug} boardId={board?._id} userEmail={(sessionUser ?? user).email} />}
          {currentView === 'reports' && <ReportsView boardSlug={boardSlug} userEmail={(sessionUser ?? user).email} />}
          {currentView === 'bugs' && <BugsView filters={bugFilters} />}
          {currentView === 'changelog' && <ChangelogView />}
        </SidebarInset>
        <AdminWelcomeDialog
          open={isAdminWelcomeOpen}
          onClose={handleCloseAdminWelcome}
          userName={user.name}
          boardName={board?.name}
        />
      </AppShell>
  );
}
