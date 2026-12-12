import { NextRequest, NextResponse } from 'next/server';
import { sanitizeTopicLinks } from '@/lib/topicLinks';
import { sanitizeTopicHtml } from '@/lib/richText';
import connectDB from '@/lib/mongodb';
import Topic from '@/models/Topic';
import pusherServer, { CHANNELS, EVENTS } from '@/lib/pusher-server';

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
    
    const topics = await Topic.find({ boardId }).sort({ createdAt: -1 });
    
    return NextResponse.json(topics, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/topics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch topics', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    const body = await request.json();
    const { title, description, links, author, boardId } = body;

    if (!title || !author || !boardId) {
      return NextResponse.json(
        { error: 'Title, author, and boardId are required' },
        { status: 400 }
      );
    }

    const topic = await Topic.create({
      boardId,
      title,
      description: sanitizeTopicHtml(typeof description === 'string' ? description : ''),
      links: sanitizeTopicLinks(links),
      author,
      votes: 0,
      status: 'to-discuss',
    });

    const channelName = `${CHANNELS.LEAN_COFFEE}-${boardId}`;
    await pusherServer?.trigger(channelName, EVENTS.TOPIC_CREATED, {
      topic,
    });

    return NextResponse.json(topic, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/topics:', error);
    return NextResponse.json(
      { error: 'Failed to create topic', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
