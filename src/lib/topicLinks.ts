import { toPlainText } from '@/lib/richText';

export const MAX_TOPIC_LINKS = 10;
const MAX_LINK_LENGTH = 2048;
const URL_IN_TEXT_PATTERN = /(https?:\/\/[^\s<>"']+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]]+$/;

/** Returns a normalized http(s) URL, or null when the value is not a valid link. */
export function normalizeTopicLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LINK_LENGTH || /\s/.test(trimmed)) return null;

  const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.') || !/^[a-z\d.-]+$|^\[[\da-f:.]+\]$/i.test(url.hostname)) return null;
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

export const MAX_LINK_TITLE_LENGTH = 120;

/** Display text saved for a link, shown instead of the raw URL. */
export interface LinkTitle {
  url: string;
  title: string;
}

/** Map of URL to display text, for quick lookups in the UI. */
export type LinkTitleMap = Record<string, string>;

/** Collapses whitespace, strips control characters and caps the length. */
export function cleanLinkTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.length > MAX_LINK_TITLE_LENGTH ? `${cleaned.slice(0, MAX_LINK_TITLE_LENGTH - 1)}…` : cleaned;
}

/** Keeps only display texts for links that are on the topic. */
export function sanitizeLinkTitles(value: unknown, links: string[]): LinkTitle[] {
  if (!Array.isArray(value)) return [];
  const titles: LinkTitle[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const url = normalizeTopicLink((item as { url?: unknown }).url);
    const title = cleanLinkTitle((item as { title?: unknown }).title);
    if (!url || !title || !links.includes(url) || titles.some((entry) => entry.url === url)) continue;
    titles.push({ url, title });
  }
  return titles;
}

export function toLinkTitleMap(titles: LinkTitle[] | undefined | null): LinkTitleMap {
  const map: LinkTitleMap = {};
  for (const entry of titles ?? []) map[entry.url] = entry.title;
  return map;
}

export function fromLinkTitleMap(links: string[], map: LinkTitleMap): LinkTitle[] {
  return links.filter((url) => map[url]).map((url) => ({ url, title: map[url] }));
}

export function areSameLinkTitles(a: LinkTitleMap, b: LinkTitleMap): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}
