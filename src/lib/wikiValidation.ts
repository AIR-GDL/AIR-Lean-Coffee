import { WIKI_COLLECTION_COLORS } from '@/models/WikiCollection';

export interface CollectionInput {
  name?: string;
  description?: string;
  color?: string;
}

/** Validates a create or update payload. `isPartial` allows missing fields. */
export function validateCollectionInput(body: unknown, isPartial: boolean): { error: string } | { value: CollectionInput } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { error: 'Invalid request body' };
  const { name, description, color } = body as Record<string, unknown>;
  const value: CollectionInput = {};

  if (name !== undefined || !isPartial) {
    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 60) {
      return { error: 'name must be between 1 and 60 characters' };
    }
    value.name = name.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string' || description.trim().length > 280) {
      return { error: 'description must be at most 280 characters' };
    }
    value.description = description.trim();
  }
  if (color !== undefined) {
    if (typeof color !== 'string' || !(WIKI_COLLECTION_COLORS as readonly string[]).includes(color)) {
      return { error: `color must be one of ${WIKI_COLLECTION_COLORS.join(', ')}` };
    }
    value.color = color;
  }
  return { value };
}

export const isDuplicateKeyError = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
