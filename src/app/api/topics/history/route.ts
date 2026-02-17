import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Topic from '@/models/Topic';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get('boardId');

    if (!boardId) {
      return NextResponse.json(
        { error: 'boardId query parameter is required' },
        { status: 400 }
      );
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
