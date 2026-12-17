import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireSessionUser } from '@/lib/server/session';
import connectDB from '@/lib/mongodb';
import Topic from '@/models/Topic';
import { isBoardMember } from '@/lib/boardAccess';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get('boardId');

    if (!boardId) {
      return NextResponse.json(
        { error: 'boardId query parameter is required' },
        { status: 400 }
      );
    }

    if (!mongoose.isValidObjectId(boardId)) {
      return NextResponse.json({ error: 'A valid boardId is required' }, { status: 400 });
    }

    if (!(await isBoardMember(boardId, session.user._id))) {
      return NextResponse.json({ error: 'Only board members can do this' }, { status: 403 });
    }

    // Fetch all topics with status 'discussed' for this board, sorted by discussedAt descending
    const discussedTopics = await Topic.find({ boardId, status: 'discussed' })
      .sort({ discussedAt: -1 });

    return NextResponse.json(discussedTopics, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/topics/history:', error);
    return NextResponse.json(
      { error: 'Failed to fetch discussion history', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
