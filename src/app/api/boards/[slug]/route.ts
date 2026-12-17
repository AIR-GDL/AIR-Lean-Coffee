import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import { isBoardAdmin, isBoardMember, normalizeEmailDomains } from '@/lib/boardAccess';
import { addPreviousBoardSlug, validateBoardSlug } from '@/lib/boardSlug';
import { findBoardBySlug, checkBoardSlugAvailability } from '@/lib/server/boardSlugs';
import { getSessionUser, requireSessionUser } from '@/lib/server/session';
import { EVENTS } from '@/lib/realtime';
import { triggerBoardEvent } from '@/lib/pusher-server';
import Board from '@/models/Board';

/**
 * Board lookup. Anyone can read the name, whether a password is required and the join
 * domain rule (the join and sign-in screens need only these). The full board, including
 * its members and admins, is returned only to members of that board.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const { slug } = await params;

    const board = await findBoardBySlug(slug);

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    const hasPassword = !!board.password;
    const allowedEmailDomains = board.allowedEmailDomains ?? [];
    const user = await getSessionUser(request);
    const isMember = user ? await isBoardMember(board._id, user._id) : false;

    if (!isMember) {
      return NextResponse.json(
        { name: board.name, slug: board.slug, hasPassword, allowedEmailDomains },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        ...board,
        hasPassword,
        allowedEmailDomains,
        password: undefined,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in GET /api/boards/[slug]:', error);
    return NextResponse.json(
      { error: 'Failed to fetch board' },
      { status: 500 }
    );
  }
}

// Same salt rounds as board creation in src/app/api/boards/route.ts.
const BOARD_PASSWORD_SALT_ROUNDS = 10;
const MIN_BOARD_PASSWORD_LENGTH = 3;
const MAX_BOARD_PASSWORD_LENGTH = 100;

/**
 * Updates the board name, its custom link, its "who can join" email domains and its password. Only board admins can call this.
 * `slug` is a new custom link. The old link moves to `previousSlugs` and open pages are told through a board-updated event.
 * `password` is a string to set or change it, `null` to remove it, and absent to leave it unchanged.
 * Any other body field is ignored. The password hash is never returned.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;
    const { slug } = await params;

    const board = await findBoardBySlug(slug);
    if (!board) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    if (!(await isBoardAdmin(board._id, me._id))) {
      return NextResponse.json(
        { error: 'Only board admins can change board settings' },
        { status: 403 }
      );
    }

    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const payload = body as Record<string, unknown>;

    const update: { name?: string; slug?: string; previousSlugs?: string[]; allowedEmailDomains?: string[]; password?: string } = {};
    const hasPasswordChange = payload.password !== undefined;
    const shouldRemovePassword = payload.password === null;
    let changedSlug: string | undefined;

    if (payload.slug !== undefined) {
      if (typeof payload.slug !== 'string') {
        return NextResponse.json({ error: 'Board link must be text' }, { status: 400 });
      }
      const validation = validateBoardSlug(payload.slug);
      if (!validation.isValid) {
        return NextResponse.json({ error: `Board link: ${validation.reason}` }, { status: 400 });
      }
      if (validation.slug !== board.slug) {
        const availability = await checkBoardSlugAvailability(validation.slug, String(board._id));
        if (!availability.isAvailable) {
          return NextResponse.json({ error: availability.reason ?? 'This link is already taken' }, { status: 409 });
        }
        changedSlug = validation.slug;
        update.slug = changedSlug;
        // Stored as a whole list: MongoDB rejects $pull and $push on the same field in one update.
        update.previousSlugs = addPreviousBoardSlug(board.previousSlugs ?? [], board.slug, changedSlug);
      }
    }

    if (payload.name !== undefined) {
      if (typeof payload.name !== 'string' || payload.name.trim().length === 0 || payload.name.trim().length > 80) {
        return NextResponse.json({ error: 'Board name must be between 1 and 80 characters' }, { status: 400 });
      }
      update.name = payload.name.trim();
    }

    if (payload.allowedEmailDomains !== undefined) {
      const normalized = normalizeEmailDomains(payload.allowedEmailDomains);
      if (normalized.error !== undefined) {
        return NextResponse.json({ error: normalized.error }, { status: 400 });
      }
      update.allowedEmailDomains = normalized.domains;
    }

    if (hasPasswordChange && !shouldRemovePassword) {
      const password = typeof payload.password === 'string' ? payload.password.trim() : '';
      if (password.length < MIN_BOARD_PASSWORD_LENGTH || password.length > MAX_BOARD_PASSWORD_LENGTH) {
        return NextResponse.json(
          { error: `Password must be ${MIN_BOARD_PASSWORD_LENGTH} to ${MAX_BOARD_PASSWORD_LENGTH} characters` },
          { status: 400 }
        );
      }
      update.password = await bcrypt.hash(password, BOARD_PASSWORD_SALT_ROUNDS);
    }

    const mongoUpdate: { $set: typeof update; $unset?: { password: string } } = { $set: update };
    if (shouldRemovePassword) {
      mongoUpdate.$unset = { password: '' };
    }

    const updated = await Board.findByIdAndUpdate(board._id, mongoUpdate, { returnDocument: 'after', runValidators: true }).lean();
    if (!updated) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    if (changedSlug) {
      await triggerBoardEvent(updated._id, EVENTS.BOARD_UPDATED, { slug: changedSlug });
    }

    return NextResponse.json(
      {
        ...updated,
        hasPassword: !!updated.password,
        allowedEmailDomains: updated.allowedEmailDomains ?? [],
        password: undefined,
      },
      { status: 200 }
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      return NextResponse.json({ error: 'This link is already taken' }, { status: 409 });
    }
    console.error('Error in PATCH /api/boards/[slug]:', error);
    return NextResponse.json(
      { error: 'Failed to update board' },
      { status: 500 }
    );
  }
}
