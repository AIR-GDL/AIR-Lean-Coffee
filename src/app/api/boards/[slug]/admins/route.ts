import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Board from '@/models/Board';
import User from '@/models/User';
import type { BoardAdminSummary } from '@/types';

/**
 * Lists a board's admins, and the members who could become admins, with names and emails.
 * The requester is sent by the client in `X-Requested-By-Email` (identity is
 * client-side, see CLAUDE.md) and must be a member of the board.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const { slug } = await params;
    const requestedByEmail = request.headers.get('x-requested-by-email')?.trim().toLowerCase();

    if (!requestedByEmail) {
      return NextResponse.json(
        { error: 'X-Requested-By-Email header is required' },
        { status: 400 }
      );
    }

    const board = await Board.findOne({ slug });
    if (!board) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    const requester = await User.findOne({ email: requestedByEmail });
    const isMember =
      requester &&
      (board.members.some((id) => id.toString() === requester._id.toString()) ||
        board.admins.some((id) => id.toString() === requester._id.toString()));

    if (!isMember) {
      return NextResponse.json(
        { error: 'Only board members can view admins' },
        { status: 403 }
      );
    }

    const boardUsers = await User.find({ _id: { $in: [...board.admins, ...board.members] } })
      .select('name email')
      .lean();

    const creatorId = board.createdBy.toString();
    const adminIds = new Set(board.admins.map((id) => id.toString()));
    const toSummary = (user: (typeof boardUsers)[number]): BoardAdminSummary => ({
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      isCreator: user._id.toString() === creatorId,
    });
    const byName = (a: BoardAdminSummary, b: BoardAdminSummary) => a.name.localeCompare(b.name);

    const admins = boardUsers
      .filter((user) => adminIds.has(user._id.toString()))
      .map(toSummary)
      .sort((a, b) => Number(b.isCreator) - Number(a.isCreator) || byName(a, b));

    // Members who are not admins yet, offered as candidates in the dialog.
    const candidates = boardUsers
      .filter((user) => !adminIds.has(user._id.toString()))
      .map(toSummary)
      .sort(byName);

    return NextResponse.json({ admins, candidates }, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/boards/[slug]/admins:', error);
    return NextResponse.json(
      { error: 'Failed to load admins' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const { slug } = await params;
    const body = await request.json();
    const { adminEmail, requestedByEmail } = body;

    if (!adminEmail || !requestedByEmail) {
      return NextResponse.json(
        { error: 'adminEmail and requestedByEmail are required' },
        { status: 400 }
      );
    }

    const board = await Board.findOne({ slug });

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    // Verify the requester is an admin of this board
    const requester = await User.findOne({ email: requestedByEmail.toLowerCase() });
    if (!requester) {
      return NextResponse.json(
        { error: 'Requester not found' },
        { status: 404 }
      );
    }

    const isAdmin = board.admins.some(
      (id) => id.toString() === requester._id.toString()
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Only board admins can add other admins' },
        { status: 403 }
      );
    }

    // Find the user to add as admin
    const newAdmin = await User.findOne({ email: adminEmail.toLowerCase() });

    if (!newAdmin) {
      return NextResponse.json(
        { error: 'User not found. They must register first.' },
        { status: 404 }
      );
    }

    // Add as admin + member (if not already)
    await Board.findByIdAndUpdate(board._id, {
      $addToSet: { admins: newAdmin._id, members: newAdmin._id },
    });

    // Add board to user's boards list
    await User.findByIdAndUpdate(newAdmin._id, {
      $addToSet: { boards: board._id },
    });

    return NextResponse.json(
      { message: `${newAdmin.name} added as admin` },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in POST /api/boards/[slug]/admins:', error);
    return NextResponse.json(
      { error: 'Failed to add admin' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const { slug } = await params;
    const body = await request.json();
    const { adminEmail, requestedByEmail } = body;

    if (!adminEmail || !requestedByEmail) {
      return NextResponse.json(
        { error: 'adminEmail and requestedByEmail are required' },
        { status: 400 }
      );
    }

    const board = await Board.findOne({ slug });

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    // Verify the requester is an admin
    const requester = await User.findOne({ email: requestedByEmail.toLowerCase() });
    if (!requester) {
      return NextResponse.json(
        { error: 'Requester not found' },
        { status: 404 }
      );
    }

    const isAdmin = board.admins.some(
      (id) => id.toString() === requester._id.toString()
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Only board admins can remove admins' },
        { status: 403 }
      );
    }

    // Cannot remove the board creator from admins
    const targetUser = await User.findOne({ email: adminEmail.toLowerCase() });
    if (!targetUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    if (board.createdBy.toString() === targetUser._id.toString()) {
      return NextResponse.json(
        { error: 'Cannot remove the board creator from admins' },
        { status: 400 }
      );
    }

    await Board.findByIdAndUpdate(board._id, {
      $pull: { admins: targetUser._id },
    });

    return NextResponse.json(
      { message: `${targetUser.name} removed from admins` },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in DELETE /api/boards/[slug]/admins:', error);
    return NextResponse.json(
      { error: 'Failed to remove admin' },
      { status: 500 }
    );
  }
}
