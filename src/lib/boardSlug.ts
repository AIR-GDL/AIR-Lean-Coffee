/**
 * Custom board links. Shared by the client and the server, so this module must
 * not import anything that only runs on the server.
 */

export const BOARD_SLUG_MIN_LENGTH = 3;
export const BOARD_SLUG_MAX_LENGTH = 40;
export const BOARD_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_PREVIOUS_BOARD_SLUGS = 10;

/**
 * Top-level route segments under src/app/, plus names kept free for future pages.
 * `default` is not reserved.
 */
export const RESERVED_BOARD_SLUGS: readonly string[] = [
  'admin',
  'api',
  'bugs',
  'dashboard',
  'forgot-password',
  'history',
  'new',
  'reset-password',
  'settings',
  'sign-in',
  'sign-up',
  'verify-email',
];

/** Trims, lowercases and turns runs of whitespace into a single hyphen. */
export function normalizeBoardSlug(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, '-');
}

export type BoardSlugValidation =
  | { isValid: true; slug: string }
  | { isValid: false; slug: string; reason: string };

export function validateBoardSlug(input: string): BoardSlugValidation {
  const slug = normalizeBoardSlug(input);
  if (slug.length < BOARD_SLUG_MIN_LENGTH || slug.length > BOARD_SLUG_MAX_LENGTH) {
    return { isValid: false, slug, reason: `Use ${BOARD_SLUG_MIN_LENGTH} to ${BOARD_SLUG_MAX_LENGTH} characters` };
  }
  if (!BOARD_SLUG_PATTERN.test(slug)) {
    return { isValid: false, slug, reason: 'Use lowercase letters, numbers and single hyphens' };
  }
  if (RESERVED_BOARD_SLUGS.includes(slug)) {
    return { isValid: false, slug, reason: 'This link is reserved' };
  }
  return { isValid: true, slug };
}

/**
 * Returns the previous links after a change from `oldSlug` to `newSlug`: the old link
 * comes first, the new link is removed, duplicates are dropped and the list is capped.
 */
export function addPreviousBoardSlug(previousSlugs: string[], oldSlug: string, newSlug: string): string[] {
  return [oldSlug, ...previousSlugs]
    .filter((slug, index, all) => slug !== newSlug && all.indexOf(slug) === index)
    .slice(0, MAX_PREVIOUS_BOARD_SLUGS);
}
