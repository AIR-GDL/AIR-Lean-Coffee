import type { BoardReport, BoardReportRange, BoardReportTopic } from '@/types';
import { getTopicLinks } from '@/lib/topicLinks';
import { STOP_WORDS, increment, topEntries } from '@/lib/wrapped';

export interface ReportTopic {
  _id: { toString(): string };
  title: string;
  description?: string;
  links?: string[];
  author: string;
  votes: number;
  votedBy: string[];
  status: 'to-discuss' | 'discussing' | 'discussed';
  createdAt: Date;
  discussedAt?: Date | null;
  totalTimeDiscussed?: number;
}

export const REPORT_RANGES: BoardReportRange[] = ['30d', '90d', '12m', 'all'];

const DAY = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<Exclude<BoardReportRange, 'all'>, number> = { '30d': 30, '90d': 90, '12m': 365 };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const within = (date: Date | null | undefined, start: Date | null, end: Date) =>
  Boolean(date) && (!start || (date as Date) >= start) && (date as Date) < end;

function summarize(topics: ReportTopic[], start: Date | null, end: Date) {
  const proposed = topics.filter((topic) => within(topic.createdAt, start, end));
  const discussed = topics.filter((topic) => within(topic.discussedAt, start, end));
  return {
    proposed,
    discussed,
    topicsProposed: proposed.length,
    topicsDiscussed: discussed.length,
    secondsDiscussed: discussed.reduce((sum, topic) => sum + (topic.totalTimeDiscussed ?? 0), 0),
    votesCast: proposed.reduce((sum, topic) => sum + (topic.votedBy?.length ?? 0), 0),
  };
}

const toRef = (topic: ReportTopic): BoardReportTopic => ({
  id: topic._id.toString(),
  title: topic.title,
  author: topic.author,
  votes: topic.votes,
  seconds: topic.totalTimeDiscussed ?? 0,
  discussedAt: topic.discussedAt ? new Date(topic.discussedAt).toISOString() : null,
});

function buildTimeline(topics: ReportTopic[], range: BoardReportRange, now: Date) {
  // Weekly buckets for short ranges, monthly otherwise.
  if (range === '30d' || range === '90d') {
    const weeks = range === '30d' ? 5 : 13;
    const buckets = Array.from({ length: weeks }, (_, index) => {
      const end = new Date(now.getTime() - (weeks - 1 - index) * 7 * DAY);
      const start = new Date(end.getTime() - 7 * DAY);
      return { start, end, label: `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`, proposed: 0, discussed: 0 };
    });
    for (const topic of topics) {
      const p = buckets.find((bucket) => within(topic.createdAt, bucket.start, bucket.end));
      if (p) p.proposed += 1;
      const d = buckets.find((bucket) => within(topic.discussedAt, bucket.start, bucket.end));
      if (d) d.discussed += 1;
    }
    return buckets.map(({ label, proposed, discussed }) => ({ label, proposed, discussed }));
  }

  const firstDate =
    range === '12m'
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))
      : topics.reduce((min, topic) => (topic.createdAt < min ? topic.createdAt : min), now);
  const start = new Date(Date.UTC(new Date(firstDate).getUTCFullYear(), new Date(firstDate).getUTCMonth(), 1));
  const buckets: { key: string; label: string; proposed: number; discussed: number }[] = [];
  for (let cursor = new Date(start); cursor <= now; cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))) {
    const key = `${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`;
    const showYear = cursor.getUTCMonth() === 0 || buckets.length === 0;
    buckets.push({ key, label: showYear ? `${MONTHS[cursor.getUTCMonth()]} ${String(cursor.getUTCFullYear()).slice(2)}` : MONTHS[cursor.getUTCMonth()], proposed: 0, discussed: 0 });
  }
  const keyOf = (date: Date) => `${new Date(date).getUTCFullYear()}-${new Date(date).getUTCMonth()}`;
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const topic of topics) {
    const p = byKey.get(keyOf(topic.createdAt));
    if (p) p.proposed += 1;
    if (topic.discussedAt) {
      const d = byKey.get(keyOf(topic.discussedAt));
      if (d) d.discussed += 1;
    }
  }
  return buckets.map(({ label, proposed, discussed }) => ({ label, proposed, discussed }));
}

export function buildBoardReport(
  topics: ReportTopic[],
  range: BoardReportRange,
  nameByEmail: Map<string, string>,
  now = new Date(),
): BoardReport {
  const start = range === 'all' ? null : new Date(now.getTime() - RANGE_DAYS[range] * DAY);
  const current = summarize(topics, start, now);
  const previous =
    range === 'all' || !start
      ? null
      : summarize(topics, new Date(start.getTime() - RANGE_DAYS[range] * DAY), start);

  const proposerCounts = new Map<string, number>();
  const voterCounts = new Map<string, number>();
  const wordCounts = new Map<string, number>();
  const domainCounts = new Map<string, number>();
  const weekdayCounts = Array.from({ length: 7 }, () => 0);
  const people = new Set<string>();

  for (const topic of current.proposed) {
    increment(proposerCounts, topic.author.trim());
    people.add(topic.author.trim().toLowerCase());
    for (const email of topic.votedBy ?? []) {
      const voter = nameByEmail.get(email.toLowerCase()) ?? email.split('@')[0];
      increment(voterCounts, voter);
      people.add(voter.toLowerCase());
    }
    weekdayCounts[(new Date(topic.createdAt).getUTCDay() + 6) % 7] += 1;
    for (const raw of topic.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
      if (raw.length < 3 || STOP_WORDS.has(raw) || /^\d+$/.test(raw)) continue;
      increment(wordCounts, raw);
    }
    for (const link of getTopicLinks(topic)) {
      try {
        increment(domainCounts, new URL(link).hostname.replace(/^www\./, ''));
      } catch {
        // Skip malformed links.
      }
    }
  }

  const discussedWithTime = current.discussed.filter((topic) => (topic.totalTimeDiscussed ?? 0) > 0);

  return {
    range,
    totals: {
      topicsProposed: current.topicsProposed,
      topicsDiscussed: current.topicsDiscussed,
      secondsDiscussed: current.secondsDiscussed,
      votesCast: current.votesCast,
      participants: people.size,
      averageSeconds: discussedWithTime.length ? Math.round(current.secondsDiscussed / discussedWithTime.length) : 0,
      discussionRate: current.topicsProposed
        ? current.proposed.filter((topic) => topic.status === 'discussed').length / current.topicsProposed
        : 0,
    },
    previous: previous
      ? {
          topicsProposed: previous.topicsProposed,
          topicsDiscussed: previous.topicsDiscussed,
          secondsDiscussed: previous.secondsDiscussed,
          votesCast: previous.votesCast,
        }
      : null,
    status: {
      toDiscuss: topics.filter((topic) => topic.status === 'to-discuss').length,
      discussing: topics.filter((topic) => topic.status === 'discussing').length,
      discussed: topics.filter((topic) => topic.status === 'discussed').length,
    },
    timeline: buildTimeline(topics, range, now),
    weekdays: WEEKDAYS.map((label, index) => ({ label, count: weekdayCounts[index] })),
    topProposers: topEntries(proposerCounts, 6),
    topVoters: topEntries(voterCounts, 6),
    mostVoted: [...current.proposed].filter((topic) => topic.votes > 0).sort((a, b) => b.votes - a.votes).slice(0, 5).map(toRef),
    longest: [...discussedWithTime].sort((a, b) => (b.totalTimeDiscussed ?? 0) - (a.totalTimeDiscussed ?? 0)).slice(0, 5).map(toRef),
    topWords: topEntries(wordCounts, 12).map(({ name, count }) => ({ word: name, count })),
    topDomains: topEntries(domainCounts, 5).map(({ name, count }) => ({ domain: name, count })),
  };
}
