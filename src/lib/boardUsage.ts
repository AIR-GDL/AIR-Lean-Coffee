const STORAGE_KEY = 'lean-coffee-board-usage';
export const ADD_TOPIC_EVENT = 'lean-coffee:add-topic';

interface BoardUsage {
  visits: number;
  lastVisitedAt: number;
}

type UsageMap = Record<string, BoardUsage>;

function readUsage(): UsageMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UsageMap) : {};
  } catch {
    return {};
  }
}

/** Records a visit to a board so the command menu can rank boards by use. */
export function recordBoardVisit(slug: string) {
  if (typeof window === 'undefined' || !slug) return;
  const usage = readUsage();
  const current = usage[slug] ?? { visits: 0, lastVisitedAt: 0 };
  usage[slug] = { visits: current.visits + 1, lastVisitedAt: Date.now() };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usage));
  } catch {
    // Storage full or blocked: ranking falls back to the original order.
  }
}

/** Moves a board's recent-visit record to its new link after the link changes. */
export function renameBoardUsage(oldSlug: string, newSlug: string) {
  if (typeof window === 'undefined' || !oldSlug || !newSlug || oldSlug === newSlug) return;
  const usage = readUsage();
  const previous = usage[oldSlug];
  if (!previous) return;
  const current = usage[newSlug];
  usage[newSlug] = current
    ? {
        visits: current.visits + previous.visits,
        lastVisitedAt: Math.max(current.lastVisitedAt, previous.lastVisitedAt),
      }
    : previous;
  delete usage[oldSlug];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(usage));
  } catch {
    // Storage full or blocked: the old record stays where it was.
  }
}

/** Sorts boards by most recent visit, then by visit count, keeping the original order otherwise. */
export function sortBoardsByUsage<T extends { slug: string }>(boards: T[]): T[] {
  const usage = readUsage();
  return boards
    .map((board, index) => ({ board, index, usage: usage[board.slug] }))
    .sort((a, b) => {
      const lastA = a.usage?.lastVisitedAt ?? 0;
      const lastB = b.usage?.lastVisitedAt ?? 0;
      if (lastA !== lastB) return lastB - lastA;
      const visitsA = a.usage?.visits ?? 0;
      const visitsB = b.usage?.visits ?? 0;
      if (visitsA !== visitsB) return visitsB - visitsA;
      return a.index - b.index;
    })
    .map(({ board }) => board);
}

let isAddTopicPending = false;

/**
 * Asks the board to show its Add Topic dialog. The request stays pending until
 * a board consumes it, so it also works while the board view is mounting.
 */
export function requestAddTopic() {
  isAddTopicPending = true;
  window.dispatchEvent(new Event(ADD_TOPIC_EVENT));
}

/** Returns true once for each pending Add Topic request. */
export function consumeAddTopicRequest(): boolean {
  const wasPending = isAddTopicPending;
  isAddTopicPending = false;
  return wasPending;
}
