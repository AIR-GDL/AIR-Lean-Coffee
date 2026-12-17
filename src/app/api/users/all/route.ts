import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireSessionUser } from '@/lib/server/session';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Board from '@/models/Board';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get('boardId');

    if (!boardId) {
      return NextResponse.json({ error: 'boardId query parameter is required' }, { status: 400 });
    }

    if (!mongoose.isValidObjectId(boardId)) {
      return NextResponse.json({ error: 'A valid boardId is required' }, { status: 400 });
    }

    const board = await Board.findById(boardId);

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    const userId = session.user._id;
    const isMember = board.members.some((id) => id.equals(userId)) || board.admins.some((id) => id.equals(userId));
    if (!isMember) {
      return NextResponse.json({ error: 'Only board members can do this' }, { status: 403 });
    }

    // Fetch only users who are members of this board
    const users = await User.find({ _id: { $in: board.members } }).sort({ createdAt: -1 });
    return NextResponse.json(users, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/users/all:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
