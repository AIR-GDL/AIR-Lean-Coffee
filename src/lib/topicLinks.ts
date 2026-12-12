import { toPlainText } from '@/lib/richText';

export const MAX_TOPIC_LINKS = 10;
const MAX_LINK_LENGTH = 2048;
const URL_IN_TEXT_PATTERN = /(https?:\/\/[^\s<>"']+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]]+$/;

/** Returns a normalized http(s) URL, or null when the value is not a valid link. */
export function normalizeTopicLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LINK_LENGTH) return null;

  const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Validates and de-duplicates a links payload from the client. */
export function sanitizeTopicLinks(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const links: string[] = [];
  for (const item of value) {
    const link = normalizeTopicLink(item);
    if (link && !links.includes(link)) links.push(link);
    if (links.length >= MAX_TOPIC_LINKS) break;
  }
  return links;
}

/** Links saved on the topic plus any URLs written in its description. */
export function getTopicLinks(topic: { links?: string[]; description?: string }): string[] {
  const links = [...(topic.links ?? [])];
  const text = toPlainText(topic.description);
  for (const match of text.match(URL_IN_TEXT_PATTERN) ?? []) {
    const link = normalizeTopicLink(match.replace(TRAILING_PUNCTUATION, ''));
    if (link && !links.includes(link)) links.push(link);
  }
  return links;
}

/** Short label for a link, for example "agentskills.io/specification". */
export function formatLinkLabel(link: string): string {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, '');
    const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '');
    const label = `${host}${path}`;
    return label.length > 48 ? `${label.slice(0, 47)}…` : label;
  } catch {
    return link;
  }
}

export function areSameLinks(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((link, index) => link === b[index]);
}

/**
 * Adds links to a list, skipping duplicates and stopping at the limit.
 * `accepted` lists the inputs that were taken or already present, in the
 * caller's original spelling, so they can be removed from the description.
 */
export function mergeTopicLinks(current: string[], incoming: string[]) {
  const links = [...current];
  const accepted: string[] = [];
  for (const raw of incoming) {
    const link = normalizeTopicLink(raw);
    if (!link) continue;
    if (links.includes(link)) {
      accepted.push(raw);
      continue;
    }
    if (links.length >= MAX_TOPIC_LINKS) continue;
    links.push(link);
    accepted.push(raw);
  }
  return { links, accepted };
}
