'use client';

import { useEffect, useMemo, useState } from 'react';
import { checkBoardSlugAvailability } from '@/lib/api';
import { validateBoardSlug } from '@/lib/boardSlug';

export const BOARD_SLUG_CHECK_DELAY_MS = 400;

export type BoardSlugStatus =
  | { state: 'idle' }
  | { state: 'invalid'; slug: string; reason: string }
  | { state: 'checking'; slug: string }
  | { state: 'available'; slug: string }
  | { state: 'taken'; slug: string; reason: string }
  | { state: 'error'; slug: string; reason: string };

interface CheckResult {
  slug: string;
  isAvailable?: boolean;
  reason?: string;
  error?: string;
}

/**
 * Validates a custom board link as the user types and, after a short pause, asks the
 * server whether it is free. Pass `boardId` to ignore that board's own link.
 */
export function useBoardSlugAvailability(input: string, boardId?: string): BoardSlugStatus {
  const validation = useMemo(() => (input.trim() ? validateBoardSlug(input) : null), [input]);
  const [result, setResult] = useState<CheckResult | null>(null);

  const validSlug = validation?.isValid ? validation.slug : null;

  useEffect(() => {
    if (!validSlug) return;
    let isCancelled = false;
    const timer = setTimeout(() => {
      checkBoardSlugAvailability(validSlug, boardId)
        .then((availability) => {
          if (isCancelled) return;
          setResult({ slug: validSlug, isAvailable: availability.isAvailable, reason: availability.reason });
        })
        .catch((error: unknown) => {
          if (isCancelled) return;
          setResult({
            slug: validSlug,
            error: error instanceof Error ? error.message : 'Could not check the board link',
          });
        });
    }, BOARD_SLUG_CHECK_DELAY_MS);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [validSlug, boardId]);

  if (!validation) return { state: 'idle' };
  if (!validation.isValid) return { state: 'invalid', slug: validation.slug, reason: validation.reason };
  if (!result || result.slug !== validSlug) return { state: 'checking', slug: validSlug ?? '' };
  if (result.error) return { state: 'error', slug: result.slug, reason: result.error };
  if (result.isAvailable) return { state: 'available', slug: result.slug };
  return { state: 'taken', slug: result.slug, reason: result.reason ?? 'This link is already taken' };
}

/** Returns why a status blocks saving a link, or null when the link can be used. */
export function getBoardSlugBlockReason(status: BoardSlugStatus): string | null {
  if (status.state === 'idle' || status.state === 'available') return null;
  if (status.state === 'checking') return 'Wait for the link check to finish';
  if (status.state === 'invalid' || status.state === 'taken' || status.state === 'error') return status.reason;
  return null;
}
