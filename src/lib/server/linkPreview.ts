import { lookup } from 'node:dns';
import http from 'node:http';
import type { IncomingMessage } from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import type { LookupFunction } from 'node:net';
import type { Readable, Transform } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { cleanLinkTitle, normalizeTopicLink } from '@/lib/topicLinks';

const TIMEOUT_MS = 5000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const ALLOWED_PORTS = new Set(['', '80', '443']);
const CACHE_TTL_MS = 60 * 60 * 1000;
const EMPTY_CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
// Identify honestly as a link previewer; never impersonate a browser to get past bot protection.
const USER_AGENT = 'Mozilla/5.0 (compatible; LeanCoffeeLinkPreview/1.0)';

const cache = new Map<string, { title: string | null; expiresAt: number }>();

/** True for loopback, private, link-local, CGNAT, multicast and other non-public ranges. */
export function isBlockedAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (version === 6) {
    const lower = address.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedAddress(mapped[1]);
    return (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb') ||
      lower.startsWith('ff') ||
      lower.startsWith('64:ff9b') ||
      lower.startsWith('2001:db8')
    );
  }
  return true;
}

/** DNS lookup that refuses to connect to non-public addresses (checked at connect time). */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0);
    const list = Array.isArray(addresses) ? addresses : [];
    const allowed = list.find((entry) => !isBlockedAddress(entry.address));
    if (!allowed || list.some((entry) => isBlockedAddress(entry.address))) {
      return callback(new Error('Blocked address'), '', 0);
    }
    if ((options as { all?: boolean }).all) {
      // Every address has passed the check above, so Node can fall back between them (e.g. IPv6 to IPv4).
      return (callback as unknown as (err: null, addrs: typeof list) => void)(null, list);
    }
    callback(null, allowed.address, allowed.family);
  });
};

function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    mdash: '—',
    ndash: '–',
    hellip: '…',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
  };
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

/** Removes comments and elements whose text must not be read as markup (script, style, inline SVG). */
function stripNoise(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1\s*>/gi, '');
}

/** Reads one attribute value from a tag, accepting double quotes, single quotes or no quotes. */
function readAttribute(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

/** Returns the content of the first <meta> whose property or name matches the key. */
function readMetaContent(head: string, key: string): string | undefined {
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const identifier = readAttribute(tag, 'property') ?? readAttribute(tag, 'name');
    if (identifier?.trim().toLowerCase() === key) return readAttribute(tag, 'content');
  }
  return undefined;
}

/**
 * Reads the page title from HTML. Prefers og:title, then twitter:title, then the first <title>
 * in the head, because sites often put the clean headline in the social meta tags.
 */
export function extractTitle(html: string): string | null {
  const head = stripNoise(html).split(/<\/head\s*>/i)[0];
  const ogTitle = readMetaContent(head, 'og:title');
  const twitterTitle = readMetaContent(head, 'twitter:title');
  const titleTag = head.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  const raw = ogTitle?.trim() || twitterTitle?.trim() || titleTag || '';
  return cleanLinkTitle(decodeEntities(raw));
}

function createDecoder(encoding: string): Transform | null {
  const value = encoding.trim().toLowerCase();
  if (value === 'gzip' || value === 'x-gzip') return createGunzip();
  if (value === 'deflate') return createInflate();
  if (value === 'br') return createBrotliDecompress();
  return null;
}

/** Reads decompressed HTML until the head closes, the body starts, or the byte cap is reached. */
function readHtml(response: IncomingMessage, status: number): Promise<{ status: number; html: string }> {
  return new Promise((resolve, reject) => {
    const decoder = createDecoder(String(response.headers['content-encoding'] ?? ''));
    const body: Readable = decoder ? response.pipe(decoder) : response;
    const utf8 = new StringDecoder('utf8');
    let size = 0;
    let html = '';
    let settled = false;

    const finish = (text: string) => {
      if (settled) return;
      settled = true;
      resolve({ status, html: text });
    };

    response.on('error', reject);
    body.on('error', reject);
    body.on('data', (chunk: Buffer) => {
      size += chunk.length;
      html += utf8.write(chunk);
      if (size >= MAX_BYTES || /<\/head\s*>|<body[\s>]/i.test(html)) {
        body.destroy();
        response.destroy();
        finish(html);
      }
    });
    body.on('end', () => finish(html + utf8.end()));
  });
}

function requestPage(url: URL): Promise<{ status: number; location?: string; html?: string }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const request = client.get(
      url,
      {
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9,es;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400 && response.headers.location) {
          response.resume();
          return resolve({ status, location: response.headers.location });
        }
        const type = String(response.headers['content-type'] ?? '');
        const isSuccess = status >= 200 && status < 300;
        if (!isSuccess || !/text\/html|application\/xhtml/i.test(type)) {
          response.resume();
          return resolve({ status });
        }
        readHtml(response, status).then(resolve, reject);
      },
    );
    request.on('timeout', () => request.destroy(new Error('Timed out')));
    request.on('error', reject);
  });
}

/** Fetches a public page and returns its title, or null when it can't be read. */
export async function fetchLinkTitle(rawUrl: string): Promise<string | null> {
  const normalized = normalizeTopicLink(rawUrl);
  if (!normalized) return null;

  const cached = cache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) return cached.title;

  let current = new URL(normalized);
  let title: string | null = null;
  let ttl = EMPTY_CACHE_TTL_MS;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if ((current.protocol !== 'http:' && current.protocol !== 'https:') || !ALLOWED_PORTS.has(current.port)) break;
      if (current.username || current.password) break;
      if (isIP(current.hostname.replace(/^\[|\]$/g, '')) && isBlockedAddress(current.hostname.replace(/^\[|\]$/g, ''))) break;
      const result = await requestPage(current);
      if (result.location) {
        current = new URL(result.location, current);
        continue;
      }
      title = result.html ? extractTitle(result.html) : null;
      ttl = title ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS;
      break;
    }
  } catch {
    // Network errors and timeouts are not cached, so the next request can retry.
    return null;
  }

  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(normalized, { title, expiresAt: Date.now() + ttl });
  return title;
}
