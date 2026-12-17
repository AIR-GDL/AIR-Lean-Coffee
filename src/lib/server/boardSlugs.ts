import Board from '@/models/Board';
import { validateBoardSlug } from '@/lib/boardSlug';

export interface BoardSlugAvailability {
  slug: string;
  isValid: boolean;
  isAvailable: boolean;
  reason?: string;
}

/**
 * Finds a board by its current link, then by its previous links, so old URLs keep
 * working. Callers that accept a slug from the URL must use this helper. Callers
 * that need the current link should read `board.slug` and redirect when it differs.
 */
export async function findBoardBySlug(slug: string) {
  const current = await Board.findOne({ slug }).lean();
  if (current) return current;
  return Board.findOne({ previousSlugs: slug }).lean();
}

/**
 * Checks a custom link against the database. A link is taken when another board uses it
 * as its current link or lists it as a previous link. Pass `excludeBoardId` to ignore the
 * board that is being edited.
 */
export async function checkBoardSlugAvailability(
  input: string,
  excludeBoardId?: string,
): Promise<BoardSlugAvailability> {
  const validation = validateBoardSlug(input);
  if (!validation.isValid) {
    return { slug: validation.slug, isValid: false, isAvailable: false, reason: validation.reason };
  }

  const filter: Record<string, unknown> = {
    $or: [{ slug: validation.slug }, { previousSlugs: validation.slug }],
  };
  if (excludeBoardId) filter._id = { $ne: excludeBoardId };

  const isTaken = Boolean(await Board.exists(filter));
  if (isTaken) {
    return { slug: validation.slug, isValid: true, isAvailable: false, reason: 'This link is already taken' };
  }
  return { slug: validation.slug, isValid: true, isAvailable: true };
}
