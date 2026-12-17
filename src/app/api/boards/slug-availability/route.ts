import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import { isBoardAdmin } from '@/lib/boardAccess';
import { checkBoardSlugAvailability } from '@/lib/server/boardSlugs';
import { requireSessionUser } from '@/lib/server/session';

/**
 * Reports whether a custom board link can be used. Pass `boardId` to ignore that board's
 * own link while editing; only that board's admins may do so.
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;

    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug') ?? '';
    const boardId = searchParams.get('boardId') ?? undefined;

    if (boardId !== undefined) {
      if (!mongoose.isValidObjectId(boardId)) {
        return NextResponse.json({ error: 'Invalid board id' }, { status: 400 });
      }
      if (!(await isBoardAdmin(boardId, me._id))) {
        return NextResponse.json({ error: 'Only board admins can change the board link' }, { status: 403 });
      }
    }

    const availability = await checkBoardSlugAvailability(slug, boardId);
    return NextResponse.json(availability, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/boards/slug-availability:', error);
    return NextResponse.json({ error: 'Failed to check the board link' }, { status: 500 });
  }
}
