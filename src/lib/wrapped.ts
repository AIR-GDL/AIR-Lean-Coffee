import type {
  WrappedBoardStats,
  WrappedPersona,
  WrappedPerson,
  WrappedPersonalStats,
  WrappedTopicRef,
} from '@/types';
import { getTopicLinks } from '@/lib/topicLinks';
import { getEffectiveDiscussedSeconds } from '@/lib/discussionTime';

/** Shown when a voter's account cannot be found. Never the email, which is private. */
export const UNKNOWN_VOTER_NAME = 'A team member';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Maps normalized emails to display names, for resolving voters. */
export function buildNameByEmail(users: { name: string; email: string }[]): Map<string, string> {
  return new Map(users.map((user) => [normalizeEmail(user.email), user.name]));
}

export function resolveVoterName(email: string, nameByEmail: Map<string, string>): string {
  return nameByEmail.get(normalizeEmail(email))?.trim() || UNKNOWN_VOTER_NAME;
}

/** Top voters by normalized email, with names resolved after counting. */
export function resolveVoterEntries(counts: Map<string, number>, nameByEmail: Map<string, string>, limit: number): WrappedPerson[] {
  return topEntries(counts, limit).map(({ name: email, count }) => ({ name: resolveVoterName(email, nameByEmail), count }));
}

export interface WrappedTopic {
  title: string;
  description?: string;
  links?: string[];
  author: string;
  votes: number;
  votedBy: string[];
  createdAt: Date;
  discussedAt?: Date | null;
  totalTimeDiscussed?: number;
}

export interface WrappedPeriod {
  year: number;
  /** 1 to 12, or null for the whole year. */
  month: number | null;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// English and Spanish filler words left out of "top words".
export const STOP_WORDS = new Set(
  (
    'a an and are as at be by de del el en es for from how in is it la las los no of on or para por que ' +
    'se the to un una uno with y what why como con lo al su sus mas más new nuevo test vs we our you your this that'
  ).split(' '),
);

export function getPeriodRange({ year, month }: WrappedPeriod) {
  const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1));
  const end = month ? new Date(Date.UTC(year, month, 1)) : new Date(Date.UTC(year + 1, 0, 1));
  return { start, end };
}

export function getPeriodLabel({ year, month }: WrappedPeriod) {
  return month ? `${MONTHS[month - 1]} ${year}` : String(year);
}

const inRange = (date: Date | null | undefined, start: Date, end: Date) =>
  Boolean(date) && (date as Date) >= start && (date as Date) < end;

const normalizeName = (name: string) => name.trim().toLowerCase();

export function topEntries(counts: Map<string, number>, limit: number): WrappedPerson[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export function increment(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function pickPersona(stats: Omit<WrappedPersonalStats, 'persona'>): WrappedPersona {
  const { topicsProposed, votesCast, votesReceived, secondsOnTopics, rank } = stats;
  if (topicsProposed === 0 && votesCast === 0) {
    return { title: 'The Quiet Observer', description: 'You listened more than you spoke. Next round is yours.' };
  }
  if (rank === 1 && topicsProposed >= 3) {
    return { title: 'The Idea Machine', description: 'Nobody brought more topics to the table than you.' };
  }
  if (topicsProposed > 0 && votesReceived >= topicsProposed * 3) {
    return { title: 'The Crowd Favorite', description: 'When you propose something, people show up to vote.' };
  }
  if (secondsOnTopics >= 30 * 60) {
    return { title: 'The Storyteller', description: 'Your topics kept the room talking long after the timer.' };
  }
  if (votesCast >= Math.max(3, topicsProposed * 2)) {
    return { title: 'The Kingmaker', description: 'Your votes decided what the group talked about.' };
  }
  return { title: 'The Curious Mind', description: 'You kept the conversation moving with fresh questions.' };
}

export function buildWrapped(
  topics: WrappedTopic[],
  period: WrappedPeriod,
  me: { name: string; email: string },
  nameByEmail: Map<string, string>,
  maxRoundSeconds: number,
): { board: WrappedBoardStats; me: WrappedPersonalStats } {
  const { start, end } = getPeriodRange(period);
  const proposed = topics.filter((topic) => inRange(topic.createdAt, start, end));
  const discussed = topics.filter((topic) => inRange(topic.discussedAt, start, end));
  const secondsOf = (topic: WrappedTopic) => getEffectiveDiscussedSeconds(topic.totalTimeDiscussed, maxRoundSeconds);

  const proposerCounts = new Map<string, number>();
  const voterCounts = new Map<string, number>();
  const busiestCounts = new Map<string, number>();
  const wordCounts = new Map<string, number>();
  const domainCounts = new Map<string, number>();
  const people = new Set<string>();

  for (const topic of proposed) {
    const author = topic.author.trim();
    increment(proposerCounts, author);
    people.add(`name:${normalizeName(author)}`);

    for (const rawEmail of topic.votedBy ?? []) {
      const email = normalizeEmail(rawEmail);
      if (!email) continue;
      // Voters are counted by email so two people with the same name stay separate.
      increment(voterCounts, email);
      people.add(`email:${email}`);
    }

    const created = new Date(topic.createdAt);
    increment(busiestCounts, period.month ? WEEKDAYS[created.getUTCDay()] : MONTHS[created.getUTCMonth()]);

    for (const raw of topic.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
      if (raw.length < 3 || STOP_WORDS.has(raw) || /^\d+$/.test(raw)) continue;
      increment(wordCounts, raw);
    }

    for (const link of getTopicLinks(topic)) {
      try {
        increment(domainCounts, new URL(link).hostname.replace(/^www\./, ''));
      } catch {
        // Links are validated on save; skip anything unexpected.
      }
    }
  }

  const secondsDiscussed = discussed.reduce((sum, topic) => sum + secondsOf(topic), 0);
  const toRef = (topic: WrappedTopic, value: number): WrappedTopicRef => ({
    title: topic.title,
    author: topic.author,
    value,
  });
  const mostVoted = [...proposed].sort((a, b) => b.votes - a.votes)[0];
  const longest = [...discussed].sort((a, b) => secondsOf(b) - secondsOf(a))[0];
  const [busiest] = topEntries(busiestCounts, 1);
  const [topDomain] = topEntries(domainCounts, 1);
  const leaderboard = topEntries(proposerCounts, 5);

  const board: WrappedBoardStats = {
    topicsProposed: proposed.length,
    topicsDiscussed: discussed.length,
    secondsDiscussed,
    votesCast: proposed.reduce((sum, topic) => sum + (topic.votedBy?.length ?? 0), 0),
    participants: people.size,
    topProposer: leaderboard[0] ?? null,
    topVoter: resolveVoterEntries(voterCounts, nameByEmail, 1)[0] ?? null,
    mostVotedTopic: mostVoted && mostVoted.votes > 0 ? toRef(mostVoted, mostVoted.votes) : null,
    longestDiscussion:
      longest && secondsOf(longest) > 0 ? toRef(longest, secondsOf(longest)) : null,
    busiest: busiest ? { label: busiest.name, count: busiest.count } : null,
    topWords: topEntries(wordCounts, 8).map(({ name, count }) => ({ word: name, count })),
    topDomain: topDomain ? { domain: topDomain.name, count: topDomain.count } : null,
    leaderboard,
  };

  const myName = normalizeName(me.name);
  const myEmail = normalizeEmail(me.email);
  const mine = proposed.filter((topic) => normalizeName(topic.author) === myName);
  const myDiscussed = discussed.filter((topic) => normalizeName(topic.author) === myName);
  const bestTopic = [...mine].sort((a, b) => b.votes - a.votes)[0];
  const ranking = topEntries(proposerCounts, Number.MAX_SAFE_INTEGER);
  const rankIndex = ranking.findIndex((entry) => normalizeName(entry.name) === myName);

  const personal: Omit<WrappedPersonalStats, 'persona'> = {
    name: me.name,
    topicsProposed: mine.length,
    votesCast: proposed.filter((topic) => topic.votedBy?.some((email) => normalizeEmail(email) === myEmail)).length,
    votesReceived: mine.reduce((sum, topic) => sum + topic.votes, 0),
    topicsDiscussed: myDiscussed.length,
    secondsOnTopics: myDiscussed.reduce((sum, topic) => sum + secondsOf(topic), 0),
    bestTopic: bestTopic ? toRef(bestTopic, bestTopic.votes) : null,
    rank: rankIndex >= 0 ? rankIndex + 1 : null,
    totalProposers: ranking.length,
  };

  return { board, me: { ...personal, persona: pickPersona(personal) } };
}
