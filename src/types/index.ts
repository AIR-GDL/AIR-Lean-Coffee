import type { LinkTitle } from '@/lib/topicLinks';

// API response types from MongoDB
export interface Board {
  _id: string;
  slug: string;
  name: string;
  hasPassword: boolean;
  createdBy: string;
  admins: string[];
  members: string[];
  /** Lowercased email domains allowed to join. Empty means anyone can join. */
  allowedEmailDomains?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BoardAdminSummary {
  _id: string;
  name: string;
  email: string;
  isCreator: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  votesRemaining: number;
  roles: string[];
  boards: string[];
  createdAt: string;
}

export interface Topic {
  _id: string;
  boardId: string;
  title: string;
  description?: string;
  links?: string[];
  linkTitles?: LinkTitle[];
  author: string;
  votes: number;
  votedBy: string[]; // Array of user emails who voted
  status: 'to-discuss' | 'discussing' | 'discussed';
  archived: boolean; // Whether the topic has been archived
  createdAt: string;
  discussedAt?: string;
  discussionStartTime?: string; // ISO date string when discussion started (for timer recovery)
  discussionDurationMinutes?: number; // Duration in minutes when discussion started (for timer recovery)
  discussionExtraSeconds?: number | null; // Extra time added after the timer ran out, counted from discussionStartTime
  totalTimeDiscussed: number; // Total discussion time in seconds
  finalVotes?: {
    against: number;
    neutral: number;
    favor: number;
  }; // Final voting results when timer expires
  wikiCollectionId?: string | null;
  wikiNotes?: string;
  wikiUpdatedAt?: string;
  wikiUpdatedBy?: string;
}

// Client-side types
export type ColumnType = 'toDiscuss' | 'discussing' | 'discussed' | 'actions';

export interface TimerSettings {
  durationMinutes: number;
  isRunning: boolean;
  startTime: number | null;
  remainingSeconds: number | null;
  currentTopicId: string | null;
  isPaused: boolean;
  pausedRemainingSeconds: number | null;
}

export interface VoteResult {
  finishTopic: number;
  continueDiscussion: number;
}

// API request/response types
export interface CreateUserRequest {
  name: string;
  email: string;
}

export interface CreateTopicRequest {
  title: string;
  description?: string;
  links?: string[];
  linkTitles?: LinkTitle[];
  author: string;
  boardId: string;
}

export interface CreateBoardRequest {
  name: string;
  password?: string;
  /** Optional custom board link. Omit it to get a random one. */
  slug?: string;
}

export interface JoinBoardRequest {
  password?: string;
}

export interface VoteCount {
  against: number;
  neutral: number;
  favor: number;
}

export interface GlobalSettings {
  appName: string;
  brandColor: string;
  defaultVotesPerUser: number;
  defaultDiscussionMinutes: number;
  minDiscussionMinutes: number;
  maxDiscussionMinutes: number;
  /** Seconds each Wrapped slide stays on screen. */
  wrappedSlideSeconds: number;
  /** Whether Wrapped plays its soundtrack by default. */
  wrappedMusicEnabled: boolean;
}

/** Stored on the global settings document. Never returned by the public settings API. */
export interface SignupPolicySettings {
  /** Lowercased email domains allowed to sign up. An empty list allows any domain. */
  signupAllowedDomains: string[];
}

export interface UpdateTopicRequest {
  action?: 'VOTE';
  status?: 'to-discuss' | 'discussing' | 'discussed';
  title?: string;
  description?: string;
  links?: string[];
  linkTitles?: LinkTitle[];
  discussionStartTime?: string | Date;
  discussionDurationMinutes?: number;
  discussionExtraSeconds?: number | null;
  totalTimeDiscussed?: number;
  archived?: boolean;
  finalVotes?: VoteCount;
}

// Wrapped (period recap) ------------------------------------------------------

export interface WrappedPerson {
  name: string;
  count: number;
}

export interface WrappedTopicRef {
  title: string;
  author: string;
  /** Votes for "most voted", seconds for "longest discussion". */
  value: number;
}

export interface WrappedBoardStats {
  topicsProposed: number;
  topicsDiscussed: number;
  secondsDiscussed: number;
  votesCast: number;
  participants: number;
  topProposer: WrappedPerson | null;
  topVoter: WrappedPerson | null;
  mostVotedTopic: WrappedTopicRef | null;
  longestDiscussion: WrappedTopicRef | null;
  /** Busiest month in a yearly recap, busiest weekday in a monthly one. */
  busiest: { label: string; count: number } | null;
  topWords: { word: string; count: number }[];
  topDomain: { domain: string; count: number } | null;
  leaderboard: WrappedPerson[];
}

export interface WrappedPersona {
  title: string;
  description: string;
}

export interface WrappedPersonalStats {
  name: string;
  topicsProposed: number;
  votesCast: number;
  votesReceived: number;
  topicsDiscussed: number;
  secondsOnTopics: number;
  bestTopic: WrappedTopicRef | null;
  /** 1-based rank among proposers, or null without topics. */
  rank: number | null;
  totalProposers: number;
  persona: WrappedPersona;
}

export interface WrappedResponse {
  boardName: string;
  period: { year: number; month: number | null; label: string };
  board: WrappedBoardStats;
  me: WrappedPersonalStats;
}

// Board report ---------------------------------------------------------------

export type BoardReportRange = '30d' | '90d' | '12m' | 'all';

export interface BoardReportTopic {
  id: string;
  title: string;
  author: string;
  votes: number;
  seconds: number;
  discussedAt: string | null;
}

export interface BoardReport {
  range: BoardReportRange;
  totals: {
    topicsProposed: number;
    topicsDiscussed: number;
    secondsDiscussed: number;
    votesCast: number;
    participants: number;
    averageSeconds: number;
    /** Share of proposed topics in the range that were discussed, 0..1. */
    discussionRate: number;
  };
  /** Same totals for the previous period of equal length, or null for "all". */
  previous: { topicsProposed: number; topicsDiscussed: number; secondsDiscussed: number; votesCast: number } | null;
  status: { toDiscuss: number; discussing: number; discussed: number };
  timeline: { label: string; proposed: number; discussed: number }[];
  weekdays: { label: string; count: number }[];
  topProposers: { name: string; count: number }[];
  topVoters: { name: string; count: number }[];
  mostVoted: BoardReportTopic[];
  longest: BoardReportTopic[];
  topWords: { word: string; count: number }[];
  topDomains: { domain: string; count: number }[];
}

// Wiki ------------------------------------------------------------------------

export type WikiCollectionColor = 'blue' | 'amber' | 'emerald' | 'rose' | 'violet' | 'cyan' | 'slate';

export interface WikiCollection {
  _id: string;
  name: string;
  description: string;
  color: WikiCollectionColor;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WikiPage {
  _id: string;
  title: string;
  description: string;
  links: string[];
  linkTitles: LinkTitle[];
  author: string;
  votes: number;
  createdAt: string;
  discussedAt: string | null;
  totalTimeDiscussed: number;
  collectionId: string | null;
  notes: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface WikiResponse {
  boardName: string;
  canManageCollections: boolean;
  collections: WikiCollection[];
  pages: WikiPage[];
}
