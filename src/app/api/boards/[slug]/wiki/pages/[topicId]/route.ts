import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import { getBoardAccess } from '@/lib/boardAccess';
import { requireSessionUser } from '@/lib/server/session';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
import { sanitizeTopicHtml } from '@/lib/richText';
import Topic from '@/models/Topic';
import WikiCollection from '@/models/WikiCollection';

const MAX_NOTES_LENGTH = 50_000;

/**
 * Updates a discussed topic's wiki fields: its collection and its notes.
 * Any board member can edit. Only `collectionId` and `notes` are accepted.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string; topicId: string }> }) {
  try {
    await connectDB();
    const { slug, topicId } = await params;
    if (!mongoose.isValidObjectId(topicId)) return NextResponse.json({ error: 'Page not found' }, { status: 404 });
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const access = await getBoardAccess(slug, auth.user);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });

    const body = await request.json().catch(() => null);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { collectionId, notes } = body as Record<string, unknown>;
    const update: Record<string, unknown> = {};

    if (collectionId !== undefined) {
      if (collectionId === null) {
        update.wikiCollectionId = null;
      } else if (typeof collectionId !== 'string' || !mongoose.isValidObjectId(collectionId)) {
        return NextResponse.json({ error: 'collectionId must be a collection id or null' }, { status: 400 });
      } else {
        const exists = await WikiCollection.exists({ _id: collectionId, boardId: access.board._id });
        if (!exists) return NextResponse.json({ error: 'Collection not found on this board' }, { status: 400 });
        update.wikiCollectionId = collectionId;
      }
    }
    if (notes !== undefined) {
      if (typeof notes !== 'string' || notes.length > MAX_NOTES_LENGTH) {
        return NextResponse.json({ error: `notes must be text up to ${MAX_NOTES_LENGTH} characters` }, { status: 400 });
      }
      update.wikiNotes = sanitizeTopicHtml(notes);
    }
    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }
    update.wikiUpdatedAt = new Date();
    update.wikiUpdatedBy = access.requester.name;

    const topic = await Topic.findOneAndUpdate(
      { _id: topicId, boardId: access.board._id, status: 'discussed' },
      { $set: update },
      { returnDocument: 'after' },
    ).select('wikiCollectionId wikiNotes wikiUpdatedAt wikiUpdatedBy');
    if (!topic) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

    await triggerBoardEvent(access.board._id, EVENTS.WIKI_UPDATED, {});
    return NextResponse.json({
      collectionId: topic.wikiCollectionId ? topic.wikiCollectionId.toString() : null,
      notes: topic.wikiNotes ?? '',
      updatedAt: topic.wikiUpdatedAt?.toISOString() ?? null,
      updatedBy: topic.wikiUpdatedBy ?? null,
    });
  } catch (error) {
    console.error('Error updating wiki page:', error);
    return NextResponse.json({ error: 'Failed to update the page' }, { status: 500 });
  }
}
