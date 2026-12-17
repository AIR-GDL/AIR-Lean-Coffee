'use client';

import { ADD_TOPIC_EVENT, consumeAddTopicRequest } from '@/lib/boardUsage';
import { getTopicLinks, mergeTopicLinks, fromLinkTitleMap, type LinkTitleMap } from '@/lib/topicLinks';
import { TopicLinksField } from './TopicLinks';
import { RichTextEditor } from './RichTextEditor';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { DndContext, DragEndEvent, DragOverlay, pointerWithin, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { User, TimerSettings, ColumnType, type Topic } from '@/types';
import { getRoundSeconds } from '@/lib/discussionTime';
import { useTopics } from '@/hooks/useTopics';
import { useUsers } from '@/hooks/useUsers';
import { usePusher } from '@/hooks/usePusher';
import { createTopic, updateTopic, deleteTopic, deleteUser } from '@/lib/api';
import Column from './Column';
import TopicCard from './TopicCard';
import Timer from './Timer';
import confetti from 'canvas-confetti';
import { useRouter } from 'next/navigation';
import { useGlobalLoader } from '@/context/LoaderContext';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchTrigger } from '@/components/SearchTrigger';
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { EVENTS, type RealtimeEvent } from '@/lib/realtime';
import { MessageSquarePlus, MessagesSquare, Play, Trash2, UserMinus, Users } from 'lucide-react';
import { DialogHeading, DialogSubject } from './DialogHeading';
import { beaconBoardEvent, broadcastBoardEvent } from '@/lib/realtimeClient';
import { toast } from '@/lib/toast';
import SettingsView from './SettingsView';
import { BoardSkeleton } from './ViewSkeletons';
import { AdminTimeUpDialog, TopicVoteDialog } from './TimeUpDialogs';

interface BoardProps {
  user: User;
  boardId?: string;
  boardName?: string;
  onLogout: () => void;
  timerSettings: TimerSettings;
  setTimerSettings: (value: TimerSettings | ((val: TimerSettings) => TimerSettings)) => void;
  /** Re-reads the signed-in user (roles, votes remaining) from the session. */
  refreshUser: () => void;
  selectedParticipants: Set<string>;
  setSelectedParticipants: React.Dispatch<React.SetStateAction<Set<string>>>;
  isSelectMode: boolean;
  setIsSelectMode: React.Dispatch<React.SetStateAction<boolean>>;
  showDeleteParticipantsModal: boolean;
  setShowDeleteParticipantsModal: React.Dispatch<React.SetStateAction<boolean>>;
}

// Helper function to map DB status to column ID
const statusToColumnId = (status: string): ColumnType => {
  const mapping: Record<string, ColumnType> = {
    'to-discuss': 'toDiscuss',
    'discussing': 'discussing',
    'discussed': 'discussed',
  };
  return mapping[status] || 'toDiscuss';
};

// Helper function to map column ID to DB status
const columnIdToStatus = (columnId: ColumnType): 'to-discuss' | 'discussing' | 'discussed' => {
  const mapping: Record<string, 'to-discuss' | 'discussing' | 'discussed'> = {
    toDiscuss: 'to-discuss',
    discussing: 'discussing',
    discussed: 'discussed',
  };
  return mapping[columnId] || 'to-discuss';
};

/** Seconds to bank for the round running on a topic, limited to that round's allowed length. */
function getTopicRoundSeconds(topic: Topic | undefined, startTime: number, fallbackDurationMinutes: number) {
  return getRoundSeconds({
    startTime,
    now: Date.now(),
    durationMinutes: topic?.discussionDurationMinutes ?? fallbackDurationMinutes,
    extraSeconds: topic?.discussionExtraSeconds ?? null,
  });
}

export default function Board({ 
  user: initialUser, 
  boardId,
  boardName,
  onLogout, 
  timerSettings, 
  setTimerSettings,
  refreshUser,
  selectedParticipants,
  setSelectedParticipants,
  isSelectMode,
  setIsSelectMode,
  showDeleteParticipantsModal,
  setShowDeleteParticipantsModal,
}: BoardProps) {
  const router = useRouter();
  const { topics, isLoading, mutate } = useTopics(boardId);
  const { users, mutate: mutateUsers } = useUsers(boardId);
  const { hideLoader } = useGlobalLoader();
  const [user, setLocalUser] = useState<User>(initialUser);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [showAddTopicModal, setShowAddTopicModal] = useState(false);

  // The command menu (⌘K) can ask the board to open Add Topic.
  useEffect(() => {
    const handleAddTopicRequest = () => {
      if (consumeAddTopicRequest()) setShowAddTopicModal(true);
    };
    const pendingTimer = window.setTimeout(handleAddTopicRequest, 0);
    window.addEventListener(ADD_TOPIC_EVENT, handleAddTopicRequest);
    return () => {
      window.clearTimeout(pendingTimer);
      window.removeEventListener(ADD_TOPIC_EVENT, handleAddTopicRequest);
    };
  }, []);
  const [showConfirmDiscussModal, setShowConfirmDiscussModal] = useState(false);
  const [showVotingModal, setShowVotingModal] = useState(false);
  const [pendingTopicMove, setPendingTopicMove] = useState<{ topicId: string } | null>(null);
  const [userVote, setUserVote] = useState<'finish' | 'continue' | 'against' | 'neutral' | 'favor' | null>(null);
  const [showAddTimeSlider, setShowAddTimeSlider] = useState(false);
  const [timerExpired, setTimerExpired] = useState(false);
  const [voteCount, setVoteCount] = useState({ against: 0, neutral: 0, favor: 0 });
  const [additionalMinutes, setAdditionalMinutes] = useState(5);
  // Length of the current extra-time window, so the timer bar restarts full
  // after time is added instead of measuring against the original duration.
  const [extraTime, setExtraTime] = useState<{ topicId: string; seconds: number } | null>(null);
  const [showAdminTimerChoice, setShowAdminTimerChoice] = useState(false);
  const [voteResults, setVoteResults] = useState<{ finish: string[]; continue: string[] }>({ finish: [], continue: [] });
  const [isVotingActive, setIsVotingActive] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [showSettingsView, setShowSettingsView] = useState(false);

  const isAdmin = user.roles?.includes('admin');
  const currentTopic = topics.find((topic) => topic._id === timerSettings.currentTopicId);
  const currentTopicTitle = currentTopic?.title;
  
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDescription, setNewTopicDescription] = useState('');
  const [newTopicLinks, setNewTopicLinks] = useState<string[]>([]);
  const [newTopicLinkTitles, setNewTopicLinkTitles] = useState<LinkTitleMap>({});
  const handleExtractNewTopicLinks = (links: string[]) => {
    const { links: merged, accepted } = mergeTopicLinks(newTopicLinks, links);
    setNewTopicLinks(merged);
    return accepted;
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Track if timer has been restored to avoid infinite loops
  const timerRestoredRef = useRef(false);
  const durationUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to broadcast Pusher events via API
  const broadcastEvent = useCallback(
    (eventName: RealtimeEvent, data: Record<string, unknown>) => broadcastBoardEvent(boardId, eventName, data),
    [boardId],
  );

  // Pusher real-time subscriptions
  usePusher(boardId, {
    onTopicCreated: () => mutate(),
    onTopicUpdated: () => mutate(),
    onTopicDeleted: () => mutate(),
    onDurationChanged: (data) => {
      if (data.changedBy !== user.email) {
        setTimerSettings((prev: TimerSettings) => ({ ...prev, durationMinutes: data.durationMinutes }));
      }
    },
    onUserUpdated: () => mutateUsers(),
    onUserDeleted: () => mutateUsers(),
    onDiscussionStarted: (data) => {
      // When another user starts a discussion, sync the timer
      const now = Date.now();
      const elapsedMs = now - data.startTime;
      // Extra time counts from the new start; otherwise use the full duration.
      const totalMs = data.extraSeconds ? data.extraSeconds * 1000 : data.durationMinutes * 60 * 1000;
      setExtraTime(data.extraSeconds ? { topicId: data.topicId, seconds: data.extraSeconds } : null);
      const remainingMs = Math.max(0, totalMs - elapsedMs);
      const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

      if (remainingMs > 0) {
        setTimerSettings({
          durationMinutes: data.durationMinutes,
          isRunning: true,
          isPaused: false,
          startTime: data.startTime,
          remainingSeconds,
          pausedRemainingSeconds: null,
          currentTopicId: data.topicId,
        });
      }
      mutate();
    },
    onDiscussionFinished: () => {
      // Reset timer and close voting modal for all users
      setTimerSettings({
        ...timerSettings,
        isRunning: false,
        startTime: null,
        remainingSeconds: null,
        currentTopicId: null,
        isPaused: false,
        pausedRemainingSeconds: null,
      });
      setShowVotingModal(false);
      setShowAdminTimerChoice(false);
      setIsVotingActive(false);
      setUserVote(null);
      setShowAddTimeSlider(false);
      setVoteResults({ finish: [], continue: [] });
      mutate();
      mutateUsers();
    },
    onTimeAdded: (data) => {
      // Sync added time across all clients
      setExtraTime({ topicId: data.topicId, seconds: data.additionalSeconds });
      setTimerSettings({
        ...timerSettings,
        isRunning: true,
        isPaused: false,
        startTime: data.newStartTime,
        remainingSeconds: data.additionalSeconds,
        pausedRemainingSeconds: null,
        currentTopicId: data.topicId,
      });
      setShowVotingModal(false);
      setShowAdminTimerChoice(false);
      setIsVotingActive(false);
      setShowAddTimeSlider(false);
      setUserVote(null);
      setVoteResults({ finish: [], continue: [] });
    },
    onVotingStarted: (data) => {
      // When voting is started (by admin), show voting modal for all users
      if (data.reason === 'timer-expired') {
        setTimerSettings({
          ...timerSettings,
          isRunning: false,
          isPaused: true,
          pausedRemainingSeconds: 0,
        });
      }
      setVoteResults({ finish: [], continue: [] });
      setIsVotingActive(true);
      setShowAdminTimerChoice(false);
      setShowVotingModal(true);
      setUserVote(null);
      setShowAddTimeSlider(false);
    },
    onVoteCast: (data) => {
      // Update live vote counts
      setVoteResults((prev) => {
        const newResults = { ...prev };
        // Remove from both lists first (in case of re-vote)
        newResults.finish = newResults.finish.filter((e) => e !== data.voterEmail);
        newResults.continue = newResults.continue.filter((e) => e !== data.voterEmail);
        // Add to the voted list
        if (data.vote === 'finish') {
          newResults.finish = [...newResults.finish, data.voterEmail];
        } else {
          newResults.continue = [...newResults.continue, data.voterEmail];
        }
        return newResults;
      });
    },
    onVotingResolved: (data) => {
      if (data.result === 'finish') {
        // Reset timer and close modal
        setTimerSettings({
          ...timerSettings,
          isRunning: false,
          startTime: null,
          remainingSeconds: null,
          currentTopicId: null,
          isPaused: false,
          pausedRemainingSeconds: null,
        });
        setShowVotingModal(false);
        setShowAdminTimerChoice(false);
        setIsVotingActive(false);
        setUserVote(null);
        setShowAddTimeSlider(false);
        setVoteResults({ finish: [], continue: [] });
        mutate();
        mutateUsers();
        // Confetti for everyone
        setTimeout(() => {
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }, 100);
      }
      // 'continue' with time added is handled by onTimeAdded
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Keep the local copy in step with the session user (refreshed through refreshUser)
  useEffect(() => {
    setLocalUser(initialUser);
  }, [initialUser]);

  const sendUserLeftEvent = useCallback((userId: string | undefined) => {
    if (!userId) return;
    beaconBoardEvent(boardId, EVENTS.USER_LEFT, { userId });
  }, [boardId]);

  // Trigger user-joined event when user loads and user-left when unmounts
  useEffect(() => {
    if (initialUser?._id) {
      void broadcastBoardEvent(boardId, EVENTS.USER_JOINED, { userId: initialUser._id });

      const handleBeforeUnload = () => {
        sendUserLeftEvent(initialUser._id);
      };

      window.addEventListener('beforeunload', handleBeforeUnload);

      // Cleanup: trigger user-left when component unmounts
      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        sendUserLeftEvent(initialUser._id);
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(initialUser._id);
          return newSet;
        });
      };
    }
  }, [initialUser?._id, sendUserLeftEvent, boardId]);

  // Update current user when users list changes (vote returns)
  // Also check if user still exists (wasn't deleted by another session)
  useEffect(() => {
    if (user && users.length > 0) {
      const updatedUser = users.find(u => u.email === user.email);
      
      // If user was deleted by another session, redirect to register
      if (!updatedUser) {
        console.warn('User was deleted from another session');
        router.push('/');
        return;
      }
      
      const rolesChanged = JSON.stringify(updatedUser.roles) !== JSON.stringify(user.roles);
      const votesChanged = updatedUser.votesRemaining !== user.votesRemaining;
      if (rolesChanged || votesChanged) {
        setLocalUser(updatedUser);
        refreshUser();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  // Restore timer if a topic is currently being discussed
  useEffect(() => {
    if (isLoading) return;

    const discussingTopic = topics.find(t => t.status === 'discussing');

    if (!discussingTopic || !discussingTopic.discussionStartTime || !discussingTopic.discussionDurationMinutes) {
      // No discussing topic — reset timer but preserve durationMinutes
      if (timerSettings.isRunning || timerSettings.currentTopicId) {
        setTimerSettings((prev: TimerSettings) => ({
          ...prev,
          isRunning: false,
          startTime: null,
          remainingSeconds: null,
          currentTopicId: null,
          isPaused: false,
          pausedRemainingSeconds: null,
        }));
      }
      timerRestoredRef.current = false;
      return;
    }

    // Already restored for this exact topic — skip
    if (timerRestoredRef.current && timerSettings.currentTopicId === discussingTopic._id) {
      return;
    }

    const now = Date.now();
    // Convert ISO string to timestamp
    const startTime = discussingTopic.discussionStartTime ? new Date(discussingTopic.discussionStartTime).getTime() : now;
    const durationMinutes = Number(discussingTopic.discussionDurationMinutes);
    const extraSeconds = discussingTopic.discussionExtraSeconds ?? null;
    // After a reload during extra time, count down the extra time, not the original duration.
    const totalMs = extraSeconds ? extraSeconds * 1000 : durationMinutes * 60 * 1000;
    setExtraTime(extraSeconds ? { topicId: discussingTopic._id, seconds: extraSeconds } : null);
    const elapsedMs = now - startTime;
    const remainingMs = Math.max(0, totalMs - elapsedMs);
    const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

    if (remainingMs <= 0) {
      setTimerSettings((prev: TimerSettings) => ({
        ...prev,
        durationMinutes: discussingTopic.discussionDurationMinutes || prev.durationMinutes,
        isRunning: false,
        isPaused: true,
        startTime,
        remainingSeconds: 0,
        pausedRemainingSeconds: 0,
        currentTopicId: discussingTopic._id,
      }));
    } else {
      setTimerSettings((prev: TimerSettings) => ({
        ...prev,
        durationMinutes: discussingTopic.discussionDurationMinutes || prev.durationMinutes,
        isRunning: true,
        isPaused: false,
        startTime: now - elapsedMs,
        remainingSeconds,
        pausedRemainingSeconds: null,
        currentTopicId: discussingTopic._id,
      }));
    }

    timerRestoredRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, topics]);

  // Show admin choice or waiting dialog when timer has expired for a discussing topic
  useEffect(() => {
    if (!timerSettings.currentTopicId) return;
    if (!timerSettings.isPaused || timerSettings.pausedRemainingSeconds !== 0) return;
    // Timer expired and topic still discussing — show the appropriate dialog
    if (isAdmin) {
      if (!showAdminTimerChoice && !showVotingModal) {
        setShowAdminTimerChoice(true);
      }
    } else {
      if (!showVotingModal && !showAdminTimerChoice) {
        setShowVotingModal(true);
        setIsVotingActive(false);
        setUserVote(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerSettings.isPaused, timerSettings.pausedRemainingSeconds, timerSettings.currentTopicId, isAdmin]);

  const getTopicsByColumn = (columnId: ColumnType) => {
    const dbStatus = columnIdToStatus(columnId);
    return topics.filter(topic => topic.status === dbStatus && !topic.archived);
  };

  const handleAddTopic = async () => {
    if (!newTopicTitle.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await createTopic({
        title: newTopicTitle.trim(),
        description: newTopicDescription.trim(),
        links: newTopicLinks,
        linkTitles: fromLinkTitleMap(newTopicLinks, newTopicLinkTitles),
        author: user.name,
        boardId: boardId || '',
      });
      
      await mutate(); // Refresh topics
      setNewTopicTitle('');
      setNewTopicDescription('');
      setNewTopicLinks([]);
      setNewTopicLinkTitles({});
      setShowAddTopicModal(false);
    } catch (error) {
      console.error('Failed to create topic:', error);
      alert('Failed to create topic. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (topicId: string) => {
    try {
      const response = await updateTopic(topicId, {
        action: 'VOTE',
      });

      // Update local user state with new votes remaining
      if ('user' in response) {
        setLocalUser(response.user);
        refreshUser();
      }

      await mutate(); // Refresh topics
    } catch (error) {
      console.error('Failed to vote:', error);
      alert(error instanceof Error ? error.message : 'Failed to vote. Please try again.');
    }
  };

  const triggerTrashConfetti = () => {
    // Create custom trash can emoji shape for confetti
    const scalar = 2;
    const trashCan = confetti.shapeFromText({ text: '🗑️', scalar });

    const defaults = {
      spread: 360,
      ticks: 60,
      gravity: 0,
      decay: 0.96,
      startVelocity: 20,
      shapes: [trashCan],
      scalar
    };

    confetti({
      ...defaults,
      particleCount: 50,
      scalar: scalar * 1.5,
      origin: { y: 0.6 }
    });
  };

  const handleDeleteTopic = async (topicId: string) => {
    try {
      await deleteTopic(topicId);
      await mutate(); // Refresh topics
      
      // Trigger trash confetti animation
      setTimeout(() => {
        triggerTrashConfetti();
      }, 100);
    } catch (error) {
      console.error('Failed to delete topic:', error);
      alert('Failed to delete topic. Please try again.');
    } finally {
      hideLoader();
    }
  };

  const handleDragStart = (event: DragEndEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    // Only admins can drag cards between columns
    if (!user.roles?.includes('admin')) return;

    // If no drop target detected, return early
    if (!over) return;

    const topicId = active.id as string;
    const targetColumnId = over.id as ColumnType;
    const topic = topics.find(t => t._id === topicId);

    // Validate topic exists and is not already in target column
    if (!topic || statusToColumnId(topic.status) === targetColumnId) return;

    if (!isAdmin && (targetColumnId === 'discussing' || targetColumnId === 'discussed')) {
      return;
    }

    // Only allow moving to "Discussing" from "Top Voted" section (to-discuss with votes)
    if (targetColumnId === 'discussing') {
      if (!isAdmin) return;
      if (topic.status === 'to-discuss' && topic.votes > 0) {
        setPendingTopicMove({ topicId });
        setShowConfirmDiscussModal(true);
      }
      return;
    }

    // Allow moving between "discussing" and "discussed" columns
    if (targetColumnId === 'discussed') {
      if (!isAdmin) return;
      if (topic.status === 'discussing') {
        // If timer is running, show voting modal (finish early)
        if (timerSettings.isRunning && timerSettings.currentTopicId === topicId) {
          // Calculate current remaining time
          const elapsedMs = Date.now() - (timerSettings.startTime || 0);
          const totalMs = timerSettings.durationMinutes * 60 * 1000;
          const remainingMs = Math.max(0, totalMs - elapsedMs);
          const remainingSeconds = Math.ceil(remainingMs / 1000);
          
          // Pause timer temporarily with calculated remaining time
          setTimerSettings({
            ...timerSettings,
            isPaused: true,
            pausedRemainingSeconds: remainingSeconds,
            remainingSeconds: remainingSeconds,
          });
          // Broadcast voting-started to all clients
          broadcastEvent(EVENTS.VOTING_STARTED, {
            topicId,
            triggeredBy: user.email,
            reason: 'finish-early',
          });
        } else {
          // Allow moving from discussing to discussed (manual move)
          handleMoveToDiscussed(topicId);
        }
      }
      return;
    }

    // Prevent moving to other columns inappropriately
    if (targetColumnId === 'toDiscuss' || targetColumnId === 'actions') {
      return;
    }
  };

  const handleMoveToDiscussed = async (topicId: string) => {
    try {
      const topic = topics.find(t => t._id === topicId);
      if (!topic) return;

      // Calculate elapsed time if topic is currently being discussed
      let totalTime = topic.totalTimeDiscussed || 0;
      if (topic.status === 'discussing' && timerSettings.startTime) {
        totalTime += getTopicRoundSeconds(topic, timerSettings.startTime, timerSettings.durationMinutes);
      }

      await updateTopic(topicId, {
        status: 'discussed',
        totalTimeDiscussed: totalTime,
      });

      await mutate(); // Refresh topics
    } catch (error) {
      console.error('Failed to move topic to discussed:', error);
      alert('Failed to move topic. Please try again.');
    }
  };

  const handleToggleParticipantSelection = (userId: string) => {
    const newSelected = new Set(selectedParticipants);
    if (newSelected.has(userId)) {
      newSelected.delete(userId);
    } else {
      newSelected.add(userId);
    }
    setSelectedParticipants(newSelected);
  };

  const handleDeleteParticipants = async () => {
    if (selectedParticipants.size === 0) return;
    try {
      // Delete each selected participant
      for (const userId of selectedParticipants) {
        await deleteUser(userId);
      }

      // Refresh users list
      await mutateUsers();
      
      // Clear selection and exit select mode
      setSelectedParticipants(new Set());
      setShowDeleteParticipantsModal(false);
      setIsSelectMode(false);
    } catch (error) {
      console.error('Failed to delete participants:', error);
      alert('Failed to delete participants. Please try again.');
    }
  };

  const handleConfirmDiscuss = async () => {
    if (!pendingTopicMove) return;

    const { topicId } = pendingTopicMove;
    const nowTimestamp = Date.now();

    try {
      // The server publishes discussion-started to the board.
      await updateTopic(topicId, {
        status: 'discussing',
        discussionStartTime: new Date(nowTimestamp).toISOString(),
        discussionDurationMinutes: timerSettings.durationMinutes,
      });

      // Start timer
      setTimerSettings({
        ...timerSettings,
        isRunning: true,
        startTime: nowTimestamp,
        remainingSeconds: timerSettings.durationMinutes * 60,
        currentTopicId: topicId,
      });

      await mutate(); // Refresh topics
      setShowConfirmDiscussModal(false);
      setPendingTopicMove(null);
    } catch (error) {
      console.error('Failed to update topic status:', error);
      alert('Failed to start discussion. Please try again.');
    }
  };

  const handleTimerComplete = useCallback(() => {
    // Show voting modal but keep timer state for potential "continue"
    // Store remaining seconds as 0 to indicate timer expired
    setTimerSettings((prev) => ({
      ...prev,
      pausedRemainingSeconds: 0,
    }));

    if (isAdmin) {
      // Admin sees choice: finish topic directly or start a voting round
      setShowAdminTimerChoice(true);
    } else {
      // Non-admins see waiting message (admin will decide)
      setShowVotingModal(true);
      setIsVotingActive(false);
      setUserVote(null);
    }
  }, [isAdmin, setTimerSettings]);

  const handleAdminFinishTopic = async () => {
    const currentTopicId = timerSettings.currentTopicId;
    if (currentTopicId && timerSettings.startTime) {
      try {
        const currentTopic = topics.find(t => t._id === currentTopicId);
        const totalTime = (currentTopic?.totalTimeDiscussed || 0) + getTopicRoundSeconds(currentTopic, timerSettings.startTime, timerSettings.durationMinutes);

        await updateTopic(currentTopicId, {
          status: 'discussed',
          totalTimeDiscussed: totalTime,
        });

        await broadcastEvent(EVENTS.VOTING_RESOLVED, {
          topicId: currentTopicId,
          result: 'finish',
          resolvedBy: user.email,
        });
      } catch (error) {
        console.error('Failed to finish topic:', error);
      } finally {
        hideLoader();
      }
    }
    setShowAdminTimerChoice(false);
  };

  const handleAdminStartVoting = () => {
    setShowAdminTimerChoice(false);
    // Broadcast voting-started to all clients (including self)
    broadcastEvent(EVENTS.VOTING_STARTED, {
      topicId: timerSettings.currentTopicId,
      triggeredBy: user.email,
      reason: 'timer-expired',
    });
  };

  // Sync online users when voting modal opens
  useEffect(() => {
    if (showVotingModal && timerExpired) {
      // Request sync from other users to get accurate online count
      void broadcastEvent(EVENTS.USER_JOINED, { userId: user._id });
    }
  }, [showVotingModal, timerExpired, user._id, broadcastEvent]);

  const handleVoteSubmit = async (vote: 'finish' | 'continue' | 'against' | 'neutral' | 'favor') => {
    setUserVote(vote);

    // Broadcast this user's vote to all clients
    broadcastEvent(EVENTS.VOTE_CAST, {
      topicId: timerSettings.currentTopicId,
      voterEmail: user.email,
      vote,
    });
  };

  const handleAdminResolveVote = async (resolution: 'finish' | 'continue') => {
    if (resolution === 'finish') {
      const currentTopicId = timerSettings.currentTopicId;
      if (currentTopicId && timerSettings.startTime) {
        try {
          const currentTopic = topics.find(t => t._id === currentTopicId);
          const totalTime = (currentTopic?.totalTimeDiscussed || 0) + getTopicRoundSeconds(currentTopic, timerSettings.startTime, timerSettings.durationMinutes);

          await updateTopic(currentTopicId, {
            status: 'discussed',
            totalTimeDiscussed: totalTime,
          });

          await broadcastEvent(EVENTS.VOTING_RESOLVED, {
            topicId: currentTopicId,
            result: 'finish',
            resolvedBy: user.email,
          });
        } catch (error) {
          console.error('Failed to finish topic:', error);
        } finally {
          hideLoader();
        }
      }
    } else {
      // Continue - show add time slider for admin
      setShowAddTimeSlider(true);
    }
  };

  const handleAddTimeConfirm = () => {
    const newStartTime = Date.now();
    const additionalSeconds = additionalMinutes * 60;
    const topicId = timerSettings.currentTopicId;
    if (topicId) {
      setExtraTime({ topicId, seconds: additionalSeconds });

      // Persist the extra time so a reload resumes it, and bank the round that
      // just ended so it still counts toward the topic's discussion time.
      const currentTopic = topics.find((topic) => topic._id === topicId);
      const roundSeconds = timerSettings.startTime
        ? getTopicRoundSeconds(currentTopic, timerSettings.startTime, timerSettings.durationMinutes)
        : 0;
      const previousTotal = currentTopic?.totalTimeDiscussed ?? 0;
      updateTopic(topicId, {
        status: 'discussing',
        discussionStartTime: new Date(newStartTime).toISOString(),
        discussionExtraSeconds: additionalSeconds,
        totalTimeDiscussed: previousTotal + roundSeconds,
      }).catch((error) => {
        console.error('Failed to save added time:', error);
        toast.error('Could not save the added time', { description: 'It still runs here, but a reload will lose it.' });
      });
    }

    // Update local timer
    setTimerSettings({
      ...timerSettings,
      isRunning: true,
      isPaused: false,
      startTime: newStartTime,
      remainingSeconds: additionalSeconds,
      pausedRemainingSeconds: null,
    });
    setShowAddTimeSlider(false);
    setShowVotingModal(false);
    setShowAdminTimerChoice(false);
    setIsVotingActive(false);
    setUserVote(null);
    setVoteResults({ finish: [], continue: [] });

    // Broadcast time-added to all clients
    broadcastEvent(EVENTS.TIME_ADDED, {
      topicId: timerSettings.currentTopicId,
      additionalSeconds,
      newStartTime,
    });
  };

  const handleFinishEarly = () => {
    // Pause the timer and store current remaining time
    setTimerSettings({
      ...timerSettings,
      isRunning: false,
      isPaused: true,
      pausedRemainingSeconds: timerSettings.remainingSeconds,
    });
    // Broadcast voting-started to all clients
    broadcastEvent(EVENTS.VOTING_STARTED, {
      topicId: timerSettings.currentTopicId,
      triggeredBy: user.email,
      reason: 'finish-early',
    });
  };

  const handleDurationChange = useCallback((newDuration: number) => {
    setTimerSettings(prev => ({
      ...prev,
      durationMinutes: newDuration,
    }));

    if (isAdmin) {
      if (durationUpdateTimeoutRef.current) {
        clearTimeout(durationUpdateTimeoutRef.current);
      }

      durationUpdateTimeoutRef.current = setTimeout(() => {
        void broadcastEvent(EVENTS.DURATION_CHANGED, {
          durationMinutes: newDuration,
          changedBy: user.email,
        });
      }, 300);
    }
  }, [isAdmin, setTimerSettings, broadcastEvent, user.email]);

  useEffect(() => {
    return () => {
      if (durationUpdateTimeoutRef.current) {
        clearTimeout(durationUpdateTimeoutRef.current);
      }
    };
  }, []);

  const handleAdminContinueDiscussion = async () => {
    // Admin decides to continue - save votes and show add time slider
    const currentTopicId = timerSettings.currentTopicId;
    if (currentTopicId) {
      try {
        await updateTopic(currentTopicId, {
          finalVotes: voteCount,
        });
      } catch (error) {
        console.error('Failed to save votes:', error);
      }
    }
    setShowAddTimeSlider(true);
  };

  const handleAdminFinishDiscussion = async () => {
    // Admin decides to finish - save votes and move to discussed
    const currentTopicId = timerSettings.currentTopicId;
    if (currentTopicId && timerSettings.startTime) {
      try {
        const currentTopic = topics.find(t => t._id === currentTopicId);
        const totalTime = (currentTopic?.totalTimeDiscussed || 0) + getTopicRoundSeconds(currentTopic, timerSettings.startTime, timerSettings.durationMinutes);

        await updateTopic(currentTopicId, {
          status: 'discussed',
          totalTimeDiscussed: totalTime,
          finalVotes: voteCount,
        });


        await mutate();
        await mutateUsers();
      } catch (error) {
        console.error('Failed to finish discussion:', error);
      }
    }

    setTimerSettings({
      ...timerSettings,
      isRunning: false,
      startTime: null,
      remainingSeconds: null,
      currentTopicId: null,
      isPaused: false,
      pausedRemainingSeconds: null,
    });

    setShowVotingModal(false);
    setUserVote(null);
    setShowAddTimeSlider(false);
    setTimerExpired(false);
    setVoteCount({ against: 0, neutral: 0, favor: 0 });

    setTimeout(() => {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
    }, 100);
  };

  const handleLogout = () => {
    onLogout();
  };

  const activeTopic = activeId ? topics.find(t => t._id === activeId) : null;

  // Show settings view if requested
  if (showSettingsView) {
    return <SettingsView onBack={() => setShowSettingsView(false)} user={user} onLogout={onLogout} />;
  }

  // Keep the header in place while topics load so the layout does not jump
  if (isLoading) {
    return (
      <div className="flex flex-col h-full min-h-0 overflow-hidden">
        {/* Header with Sidebar Trigger */}
        <header className="flex-shrink-0 bg-background sticky top-0 flex h-16 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <h1 className="text-lg font-semibold">{boardName || 'Lean Coffee Board'}</h1>
          <SearchTrigger className="ml-auto" />
        </header>
        <BoardSkeleton />
      </div>
    );
  }

  const pendingTopicTitle = pendingTopicMove
    ? topics.find((topic) => topic._id === pendingTopicMove.topicId)?.title
    : undefined;
  const selectedParticipantNames = users
    .filter((participant) => selectedParticipants.has(participant._id))
    .map((participant) => participant.name)
    .join(', ');

  const activeExtraSeconds =
    extraTime && extraTime.topicId === timerSettings.currentTopicId ? extraTime.seconds : null;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Header with Sidebar Trigger */}
      <header className="flex-shrink-0 bg-background sticky top-0 flex h-16 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">{boardName || 'Lean Coffee Board'}</h1>
        <SearchTrigger className="ml-auto" />
      </header>

      {/* Timer Display */}
      {timerSettings.isRunning && timerSettings.remainingSeconds !== null && (
        <div className="flex-shrink-0 w-full px-4 pt-4 bg-background">
          <Timer
            remainingSeconds={timerSettings.remainingSeconds}
            totalSeconds={activeExtraSeconds ?? timerSettings.durationMinutes * 60}
            isExtraTime={activeExtraSeconds !== null}
            topic={currentTopic ? { title: currentTopic.title, description: currentTopic.description, author: currentTopic.author, links: getTopicLinks(currentTopic), linkTitles: currentTopic.linkTitles } : undefined}
            onTimeUp={handleTimerComplete}
            onFinishEarly={handleFinishEarly}
          />
        </div>
      )}

      {/* Board */}
      <main className="flex-1 overflow-auto min-h-0 p-4">
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full w-full">
            <Column
              id="toDiscuss"
              title="To Discuss"
              topics={getTopicsByColumn('toDiscuss')}
              user={user}
              onVote={handleVote}
              onAddTopic={() => setShowAddTopicModal(true)}
              onUpdate={() => mutate()}
              onDelete={handleDeleteTopic}
              canManageDiscussions={isAdmin}
            />

            <Column
              id="discussing"
              title="Discussing"
              topics={getTopicsByColumn('discussing')}
              user={user}
              onVote={handleVote}
              onUpdate={() => mutate()}
              onDelete={handleDeleteTopic}
              canManageDiscussions={isAdmin}
            />

            <Column
              id="discussed"
              title="Discussed"
              topics={getTopicsByColumn('discussed')}
              user={user}
              onVote={handleVote}
              onUpdate={() => mutate()}
              onDelete={handleDeleteTopic}
              canManageDiscussions={isAdmin}
            />
          </div>

          <DragOverlay>
            {activeTopic ? (
              <TopicCard
                topic={activeTopic}
                user={user}
                onVote={() => {}}
                canVote={false}
                isDraggable={false}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {/* Add Topic Modal */}
      <Dialog open={showAddTopicModal} onOpenChange={setShowAddTopicModal}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeading
            icon={MessageSquarePlus}
            title="Add a topic"
            description="Propose something the group can vote on and discuss."
          />
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="topic-title">Title *</Label>
              <Input
                id="topic-title"
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="Enter topic title"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label id="topic-description-label" htmlFor="topic-description">Description</Label>
              <RichTextEditor
                id="topic-description"
                aria-labelledby="topic-description-label"
                value={newTopicDescription}
                onChange={setNewTopicDescription}
                onExtractLinks={handleExtractNewTopicLinks}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="topic-links">Links</Label>
              <TopicLinksField
                id="topic-links"
                links={newTopicLinks}
                onChange={setNewTopicLinks}
                titles={newTopicLinkTitles}
                onTitlesChange={setNewTopicLinkTitles}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAddTopicModal(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddTopic}
              disabled={!newTopicTitle.trim() || isSubmitting}
            >
              {isSubmitting ? 'Adding…' : 'Add topic'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Discuss Modal */}
      <AlertDialog open={showConfirmDiscussModal} onOpenChange={(open) => {
        if (!open) {
          setShowConfirmDiscussModal(false);
          setPendingTopicMove(null);
        }
      }}>
        <AlertDialogContent>
          <DialogHeading
            isAlert
            icon={Play}
            title="Start the discussion?"
            description="The timer starts for everyone on the board as soon as you confirm."
          >
            {pendingTopicTitle && <DialogSubject icon={MessagesSquare} label="Topic" value={pendingTopicTitle} />}
          </DialogHeading>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowConfirmDiscussModal(false);
              setPendingTopicMove(null);
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDiscuss}>
              <Play />
              Start discussion
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Timer expired: the admin chooses what happens next */}
      <AdminTimeUpDialog
        open={showAdminTimerChoice}
        onOpenChange={(open) => {
          if (!open) setShowAdminTimerChoice(false);
        }}
        topicTitle={currentTopicTitle}
        isAddingTime={showAddTimeSlider}
        additionalMinutes={additionalMinutes}
        onAdditionalMinutesChange={setAdditionalMinutes}
        onShowAddTime={() => {
          setAdditionalMinutes(timerSettings.durationMinutes);
          setShowAddTimeSlider(true);
        }}
        onHideAddTime={() => setShowAddTimeSlider(false)}
        onConfirmAddTime={handleAddTimeConfirm}
        onFinishTopic={handleAdminFinishTopic}
        onStartVoting={handleAdminStartVoting}
      />

      {/* Vote on the next action: everyone sees this while voting is active */}
      <TopicVoteDialog
        open={showVotingModal}
        onOpenChange={(open) => {
          if (!open && !isVotingActive) {
            setShowVotingModal(false);
            setUserVote(null);
          }
        }}
        topicTitle={currentTopicTitle}
        isAdmin={Boolean(isAdmin)}
        isVotingActive={isVotingActive}
        isAddingTime={showAddTimeSlider}
        userVote={userVote === 'finish' || userVote === 'continue' ? userVote : null}
        finishVotes={voteResults.finish.length}
        continueVotes={voteResults.continue.length}
        additionalMinutes={additionalMinutes}
        onAdditionalMinutesChange={setAdditionalMinutes}
        onHideAddTime={() => setShowAddTimeSlider(false)}
        onConfirmAddTime={handleAddTimeConfirm}
        onVote={handleVoteSubmit}
        onResolveFinish={() => handleAdminResolveVote('finish')}
        onResolveAddTime={() => {
          setAdditionalMinutes(timerSettings.durationMinutes);
          handleAdminResolveVote('continue');
        }}
      />

      {/* Delete Participants Modal */}
      <AlertDialog open={showDeleteParticipantsModal} onOpenChange={setShowDeleteParticipantsModal}>
        <AlertDialogContent>
          <DialogHeading
            isAlert
            tone="destructive"
            icon={UserMinus}
            title={selectedParticipants.size === 1 ? 'Remove participant?' : `Remove ${selectedParticipants.size} participants?`}
            description="They lose their votes and leave the board. You can't undo this."
          >
            {selectedParticipantNames && (
              <DialogSubject icon={Users} label={selectedParticipants.size === 1 ? 'Participant' : 'Participants'} value={selectedParticipantNames} />
            )}
          </DialogHeading>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteParticipants}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              <Trash2 />
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
