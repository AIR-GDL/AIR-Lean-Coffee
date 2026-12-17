/**
 * Discussion time helpers. A topic's totalTimeDiscussed counts only the active
 * discussion rounds (the timer's allowed length per round), never the time a topic
 * was left open, voted on or paused between rounds.
 */

/** Longest a single topic can plausibly be discussed, in rounds of the board's max length. */
export const MAX_DISCUSSION_ROUNDS = 3;

/** Used when a board's settings are missing. */
export const FALLBACK_MAX_DISCUSSION_MINUTES = 60;

/** A single timer update may add at most this many seconds to a topic's total. */
export const MAX_DISCUSSION_TIME_INCREASE_SECONDS = 4 * 60 * 60;

interface RoundSecondsInput {
  /** When the current round started, in epoch milliseconds. */
  startTime: number;
  /** The moment the round ends, in epoch milliseconds. */
  now: number;
  /** Allowed length of the initial round, in minutes. */
  durationMinutes: number;
  /** Allowed length of an extra-time round, in seconds. Takes precedence when set. */
  extraSeconds?: number | null;
}

/**
 * Seconds to bank for one discussion round: the elapsed time, limited to the round's
 * allowed length. Time spent voting, waiting after the timer ran out or paused is
 * never counted beyond that limit.
 */
export function getRoundSeconds({ startTime, now, durationMinutes, extraSeconds }: RoundSecondsInput): number {
  const elapsedSeconds = Math.floor((now - startTime) / 1000);
  const roundLimitSeconds = extraSeconds ?? durationMinutes * 60;
  return Math.min(Math.max(0, elapsedSeconds), Math.max(0, roundLimitSeconds));
}

/** The longest round a board allows, in seconds. */
export function getMaxRoundSeconds(maxDiscussionMinutes?: number | null): number {
  const minutes = typeof maxDiscussionMinutes === 'number' && maxDiscussionMinutes > 0 ? maxDiscussionMinutes : FALLBACK_MAX_DISCUSSION_MINUTES;
  return minutes * 60;
}

/**
 * Caps a stored total at the most a topic can realistically have accumulated.
 * Topics saved before rounds were limited may hold wall-clock time, so reports read
 * them through this cap instead of trusting the raw value.
 */
export function getEffectiveDiscussedSeconds(storedSeconds: number | null | undefined, maxRoundSeconds: number): number {
  const stored = Math.max(0, storedSeconds ?? 0);
  return Math.min(stored, maxRoundSeconds * MAX_DISCUSSION_ROUNDS);
}
