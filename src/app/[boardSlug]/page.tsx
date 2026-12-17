'use client';

import { recordBoardVisit } from '@/lib/boardUsage';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { User, Board } from '@/types';
import { SignInForm } from '@/components/auth/SignInForm';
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
import { useCurrentUser, CURRENT_USER_KEY } from '@/hooks/useCurrentUser';
import { usePresenceChannel } from '@/hooks/usePusher';
import { useBoardChannel } from '@/hooks/useBoardChannel';
import { EVENTS, type RealtimeEvent } from '@/lib/realtime';
import { broadcastBoardEvent } from '@/lib/realtimeClient';
import { updateUserRole, updateUserName, fetchBoardBySlug, joinBoard } from '@/lib/api';
import { toast } from '@/lib/toast';
import JoinBoardDialog from '@/components/JoinBoardDialog';
import { AdminWelcomeDialog } from '@/components/AdminWelcomeDialog';
import { useLastKnownRole, writeLastKnownRole } from '@/lib/adminAnnouncement';
import { signOut } from '@/lib/auth-client';
import { mutate } from 'swr';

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

  const { user, isLoading: isUserLoading, mutate: mutateUser } = useCurrentUser();
  const [board, setBoard] = useState<Board | null>(null);
  const [isBoardLoading, setIsBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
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

  // An admin changed the board's link: move this open page to the new URL.
  useBoardChannel(board?._id, {
    [EVENTS.BOARD_UPDATED]: (data: { slug?: string }) => {
      if (data?.slug && data.slug !== boardSlug) router.replace(`/${data.slug}`);
    },
  });

  // Presence is authorized against membership, so join first.
  const presenceBoardId = user && board?.members?.includes(user._id) ? board._id : undefined;
  const { onlineUsers } = usePresenceChannel(presenceBoardId);

  // Load board data. Reload when the signed-in user changes: without a session the server
  // returns only the public fields (no members), so a board loaded before sign-in is incomplete.
  const currentUserId = user?._id;
  useEffect(() => {
    if (isUserLoading) return;
    const loadBoard = async () => {
      try {
        const boardData = await fetchBoardBySlug(boardSlug);
        setBoard(boardData);
        recordBoardVisit(boardData.slug);
        // An old link resolves to the board: continue on its current link.
        if (boardData.slug !== boardSlug) router.replace(`/${boardData.slug}`);
      } catch {
        setBoardError('Board not found');
      } finally {
        setIsBoardLoading(false);
      }
    };
    loadBoard();
  }, [boardSlug, currentUserId, isUserLoading, router]);

  // Derive membership status
  const isMember = !!(user && board && board.members?.includes(user._id));
  const needsPassword = !!(user && board && !isMember && board.hasPassword);

  // Client-side preview of the board's email domain rule. The server enforces it again on join.
  const allowedEmailDomains = board?.allowedEmailDomains ?? [];
  const userEmailDomain = user?.email.split('@').pop()?.toLowerCase() ?? '';
  const isDomainBlocked = !!(user && board && !isMember && allowedEmailDomains.length > 0 && !allowedEmailDomains.includes(userEmailDomain));
  const domainBlockedMessage = `This board is limited to ${allowedEmailDomains.map((domain) => `@${domain}`).join(', ')} accounts`;

  // Auto-join board after login if user is not a member
  useEffect(() => {
    if (!user || !board) return;
    if (board.members?.includes(user._id)) {
      setShowJoinDialog(false);
      return;
    }
    if (isDomainBlocked) return;

    if (board.hasPassword) {
      setShowJoinDialog(true);
    } else {
      setIsJoining(true);
      handleJoinBoard()
        .catch((error: unknown) => setJoinError(error instanceof Error ? error.message : 'Could not join this board'))
        .finally(() => setIsJoining(false));
    }
  }, [user, board, isDomainBlocked]);

  const handleJoinBoard = async (password?: string) => {
    if (!user || !board) return;
    setIsJoining(true);
    try {
      const updatedBoard = await joinBoard(boardSlug, { password });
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

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Failed to sign out:', error);
    }
    await mutate(CURRENT_USER_KEY, null);
    router.push('/');
  };

  const durationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const broadcastEvent = useCallback(
    (eventName: RealtimeEvent, data: Record<string, unknown>) => broadcastBoardEvent(board?._id, eventName, data),
    [board?._id],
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
      const updatedUser = await updateUserRole(userId, roles);
      await mutateUsers();
      if (updatedUser.email === user.email) {
        void mutateUser();
      }
      toast.success(newRole === 'admin' ? `${updatedUser.name} is now an admin` : `${updatedUser.name} is no longer an admin`);
    } catch (error) {
      console.error('Failed to update user role:', error);
      toast.error(error instanceof Error ? error.message : 'Could not change the role');
    }
  }, [user, mutateUsers, mutateUser]);

  const handleRenameParticipant = useCallback(async (userId: string, name: string) => {
    if (!user) return false;
    try {
      const updatedUser = await updateUserName(userId, name);
      await mutateUsers();
      if (updatedUser.email === user.email) {
        void mutateUser();
      }
      toast.success('Name updated');
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the name');
      return false;
    }
  }, [user, mutateUsers, mutateUser]);

  // The signed-in user's record from the board's participant list. Its roles
  // win over the session copy, so a promotion made by someone else takes
  // effect without signing in again.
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
  }, [user, selfRecord, isSelfAdmin, lastKnownRole]);

  const handleCloseAdminWelcome = useCallback(() => {
    if (user) writeLastKnownRole(user.email, 'admin');
  }, [user]);

  if (isUserLoading || isBoardLoading) {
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
      <SignInForm boardName={board?.name} />
    );
  }

  // Gate: user must be a confirmed member before seeing the board
  if (!isMember) {
    const blockedMessage = joinError || (isDomainBlocked ? domainBlockedMessage : '');
    if (blockedMessage) {
      return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
          <div role="alert" className="flex max-w-md flex-col items-center gap-4 rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-900">
            <p className="font-semibold">You cannot join this board</p>
            <p className="text-sm">{blockedMessage}</p>
            <button
              onClick={() => router.push('/')}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to boards
            </button>
          </div>
        </div>
      );
    }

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
              refreshUser={mutateUser}
              selectedParticipants={selectedParticipants}
              setSelectedParticipants={setSelectedParticipants}
              isSelectMode={isSelectMode}
              setIsSelectMode={setIsSelectMode}
              showDeleteParticipantsModal={showDeleteParticipantsModal}
              setShowDeleteParticipantsModal={setShowDeleteParticipantsModal}
            />
          )}
          {currentView === 'history' && <HistoryView boardId={board?._id} />}
          {currentView === 'wiki' && <WikiView boardSlug={boardSlug} boardId={board?._id} />}
          {currentView === 'reports' && <ReportsView boardSlug={boardSlug} />}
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
