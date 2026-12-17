import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import { isEmailDomainAllowed } from '@/lib/boardAccess';
import Board from '@/models/Board';
import User from '@/models/User';
import { findBoardBySlug } from '@/lib/server/boardSlugs';

/** Joins the signed-in user to a board, validating the board password when one is set. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;
    const { slug } = await params;
    const body = await request.json();
    const { password } = body;

    const board = await findBoardBySlug(slug);

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    // Admins and the creator are never blocked by the domain list. Everyone else must match it.
    const allowedEmailDomains = board.allowedEmailDomains ?? [];
    const isPrivileged =
      board.createdBy.toString() === me._id.toString() ||
      board.admins.some((adminId) => adminId.toString() === me._id.toString());

    if (!isPrivileged && !isEmailDomainAllowed(me.email, allowedEmailDomains)) {
      const allowedList = allowedEmailDomains.map((domain) => `@${domain}`).join(', ');
      return NextResponse.json(
        {
          error: `This board is limited to ${allowedList} accounts`,
          allowedEmailDomains,
        },
        { status: 403 }
      );
    }

    // Check if user is already a member
    const isMember = board.members.some(
      (memberId) => memberId.toString() === me._id.toString()
    );

    if (isMember) {
      const boardObj = board.toObject();
      return NextResponse.json(
        {
          ...boardObj,
          hasPassword: !!boardObj.password,
          password: undefined,
          alreadyMember: true,
        },
        { status: 200 }
      );
    }

    // If board has password, validate it
    if (board.password) {
      if (!password || typeof password !== 'string') {
        return NextResponse.json(
          { error: 'Password is required to join this board', requiresPassword: true },
          { status: 403 }
        );
      }

      const isValidPassword = await bcrypt.compare(password, board.password);

      if (!isValidPassword) {
        return NextResponse.json(
          { error: 'Invalid board password' },
          { status: 401 }
        );
      }
    }

    // Add user to board members
    await Board.findByIdAndUpdate(board._id, {
      $addToSet: { members: me._id },
    });

    // Add board to user's boards list
    await User.findByIdAndUpdate(me._id, {
      $addToSet: { boards: board._id },
    });

    const updatedBoard = await Board.findById(board._id).lean();

    return NextResponse.json(
      {
        ...updatedBoard,
        hasPassword: !!updatedBoard?.password,
        password: undefined,
        joined: true,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in POST /api/boards/[slug]/join:', error);
    return NextResponse.json(
      { error: 'Failed to join board' },
      { status: 500 }
    );
  }
}
