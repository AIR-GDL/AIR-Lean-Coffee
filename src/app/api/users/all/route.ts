import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Board from '@/models/Board';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get('boardId');

    // Strip legacy isAdmin field from all documents that still have it
    await User.updateMany({ isAdmin: { $exists: true } }, { $unset: { isAdmin: '' } });

    if (boardId) {
      // Fetch only users who are members of this board
      const board = await Board.findById(boardId);

      if (!board) {
        return NextResponse.json(
          { error: 'Board not found' },
          { status: 404 }
        );
      }

      const users = await User.find({ _id: { $in: board.members } }).sort({ createdAt: -1 });
      return NextResponse.json(users, { status: 200 });
    }
    
    // Fallback: return all users (for backwards compatibility)
    const users = await User.find({}).sort({ createdAt: -1 });
    
    return NextResponse.json(users, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/users/all:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
