import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { sanitizeLinkTitles, sanitizeTopicLinks } from '@/lib/topicLinks';
import { sanitizeTopicHtml } from '@/lib/richText';
import { requireSessionUser } from '@/lib/server/session';
import connectDB from '@/lib/mongodb';
import Topic from '@/models/Topic';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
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
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    const body = await request.json();
    const { title, description, links, linkTitles, boardId } = body;
    const cleanLinks = sanitizeTopicLinks(links);

    if (!title || !boardId) {
      return NextResponse.json(
        { error: 'Title and boardId are required' },
        { status: 400 }
      );
    }

    if (typeof boardId !== 'string' || !mongoose.isValidObjectId(boardId)) {
      return NextResponse.json({ error: 'A valid boardId is required' }, { status: 400 });
    }

    if (!(await isBoardMember(boardId, session.user._id))) {
      return NextResponse.json({ error: 'Only board members can do this' }, { status: 403 });
    }

    // The author is the signed-in user, never a name sent by the browser.
    const topic = await Topic.create({
      boardId,
      title,
      description: sanitizeTopicHtml(typeof description === 'string' ? description : ''),
      links: cleanLinks,
      linkTitles: sanitizeLinkTitles(linkTitles, cleanLinks),
      author: session.user.name,
      votes: 0,
      status: 'to-discuss',
    });

    await triggerBoardEvent(boardId, EVENTS.TOPIC_CREATED, { topicId: topic._id.toString() });

    return NextResponse.json(topic, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/topics:', error);
    return NextResponse.json(
      { error: 'Failed to create topic', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
