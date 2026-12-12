import sanitizeHtml from 'sanitize-html';

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'a', 'code', 'pre', 'blockquote', 'hr'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer nofollow' }),
  },
};

const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*?>/i;

/** True when the description was written with the rich text editor. */
export function isRichText(value: string | undefined | null): boolean {
  return Boolean(value && HTML_TAG_PATTERN.test(value));
}

/** Sanitizes a description. Plain text passes through unchanged. */
export function sanitizeTopicHtml(value: string | undefined | null): string {
  if (!value) return '';
  if (!isRichText(value)) return value;
  return sanitizeHtml(value, SANITIZE_OPTIONS).trim();
}

/** Converts a description to plain text for previews, keeping link URLs. */
export function toPlainText(value: string | undefined | null): string {
  if (!value) return '';
  if (!isRichText(value)) return value;

  const withBreaks = value
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_match, href: string, text: string) =>
      text.replace(/<[^>]+>/g, '').trim() === href ? href : `${text} (${href})`,
    )
    .replace(/<\/(p|li|blockquote|h[1-3]|pre)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n');

  const text = sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} });
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** True when the editor content has no visible text. */
export function isEmptyRichText(value: string | undefined | null): boolean {
  return toPlainText(value).trim().length === 0;
}
