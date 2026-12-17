import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import Board from '@/models/Board';
import User from '@/models/User';
import AppSettings from '@/models/AppSettings';
import { validateBoardSlug } from '@/lib/boardSlug';
import { checkBoardSlugAvailability } from '@/lib/server/boardSlugs';

/** Lists the boards the signed-in user belongs to. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;

    const boards = await Board.find({ _id: { $in: me.boards } })
      .sort({ updatedAt: -1 })
      .lean();

    const sanitized = boards.map((board) => ({
      ...board,
      hasPassword: !!board.password,
      password: undefined,
    }));

    return NextResponse.json(sanitized, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/boards:', error);
    return NextResponse.json(
      { error: 'Failed to fetch boards' },
      { status: 500 }
    );
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

/** Creates a board. The signed-in user becomes its creator, admin and member. */
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;

    const body = await request.json();
    const { name, password, slug } = body;

    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'Board name is required' },
        { status: 400 }
      );
    }

    let customSlug: string | undefined;
    if (slug !== undefined && slug !== null && slug !== '') {
      if (typeof slug !== 'string') {
        return NextResponse.json({ error: 'Board link must be text' }, { status: 400 });
      }
      const validation = validateBoardSlug(slug);
      if (!validation.isValid) {
        return NextResponse.json({ error: `Board link: ${validation.reason}` }, { status: 400 });
      }
      const availability = await checkBoardSlugAvailability(validation.slug);
      if (!availability.isAvailable) {
        return NextResponse.json({ error: availability.reason ?? 'This link is already taken' }, { status: 409 });
      }
      customSlug = validation.slug;
    }

    let hashedPassword: string | undefined;
    if (typeof password === 'string' && password.trim()) {
      hashedPassword = await bcrypt.hash(password.trim(), 10);
    }

    const board = await Board.create({
      name: name.trim(),
      password: hashedPassword,
      ...(customSlug ? { slug: customSlug } : {}),
      createdBy: me._id,
      admins: [me._id],
      members: [me._id],
    });

    // Add board to user's boards list
    await User.findByIdAndUpdate(me._id, {
      $addToSet: { boards: board._id },
    });

    // Create default settings for the board
    await AppSettings.create({
      boardId: board._id,
    });

    const boardResponse = board.toObject();
    return NextResponse.json(
      {
        ...boardResponse,
        hasPassword: !!boardResponse.password,
        password: undefined,
      },
      { status: 201 }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: 'This link is already taken' }, { status: 409 });
    }
    console.error('Error in POST /api/boards:', error);
    return NextResponse.json(
      { error: 'Failed to create board', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
