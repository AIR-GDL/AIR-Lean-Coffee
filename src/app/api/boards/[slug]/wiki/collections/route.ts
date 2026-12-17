import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getBoardAccess } from '@/lib/boardAccess';
import { requireSessionUser } from '@/lib/server/session';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
import { isDuplicateKeyError, validateCollectionInput } from '@/lib/wikiValidation';
import WikiCollection from '@/models/WikiCollection';

const MAX_COLLECTIONS = 50;

/** Creates a wiki collection. Any board member can create one. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await connectDB();
    const { slug } = await params;
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const access = await getBoardAccess(slug, auth.user);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });

    const validation = validateCollectionInput(await request.json().catch(() => null), false);
    if ('error' in validation) return NextResponse.json({ error: validation.error }, { status: 400 });

    const count = await WikiCollection.countDocuments({ boardId: access.board._id });
    if (count >= MAX_COLLECTIONS) {
      return NextResponse.json({ error: `A board can have at most ${MAX_COLLECTIONS} collections` }, { status: 400 });
    }

    const collection = await WikiCollection.create({
      ...validation.value,
      boardId: access.board._id,
      createdBy: access.requester.email,
    });
    await triggerBoardEvent(access.board._id, EVENTS.WIKI_UPDATED, {});
    return NextResponse.json(collection, { status: 201 });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: 'A collection with that name already exists' }, { status: 409 });
    }
    console.error('Error creating wiki collection:', error);
    return NextResponse.json({ error: 'Failed to create the collection' }, { status: 500 });
  }
}
