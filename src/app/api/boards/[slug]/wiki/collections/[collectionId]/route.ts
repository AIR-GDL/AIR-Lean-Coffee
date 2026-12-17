import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import { getBoardAccess } from '@/lib/boardAccess';
import { requireSessionUser } from '@/lib/server/session';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
import { isDuplicateKeyError, validateCollectionInput } from '@/lib/wikiValidation';
import Topic from '@/models/Topic';
import WikiCollection from '@/models/WikiCollection';

type RouteParams = { params: Promise<{ slug: string; collectionId: string }> };

/** Renames or recolors a collection. Any board member can edit. */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { slug, collectionId } = await params;
    if (!mongoose.isValidObjectId(collectionId)) return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const access = await getBoardAccess(slug, auth.user);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });

    const validation = validateCollectionInput(await request.json().catch(() => null), true);
    if ('error' in validation) return NextResponse.json({ error: validation.error }, { status: 400 });

    const collection = await WikiCollection.findOneAndUpdate(
      { _id: collectionId, boardId: access.board._id },
      { $set: validation.value },
      { returnDocument: 'after', runValidators: true },
    );
    if (!collection) return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    await triggerBoardEvent(access.board._id, EVENTS.WIKI_UPDATED, {});
    return NextResponse.json(collection);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: 'A collection with that name already exists' }, { status: 409 });
    }
    console.error('Error updating wiki collection:', error);
    return NextResponse.json({ error: 'Failed to update the collection' }, { status: 500 });
  }
}

/** Deletes a collection; its pages move to Unsorted. Board admins only. */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    await connectDB();
    const { slug, collectionId } = await params;
    if (!mongoose.isValidObjectId(collectionId)) return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const access = await getBoardAccess(slug, auth.user);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });
    if (!access.isBoardAdmin) {
      return NextResponse.json({ error: 'Only board admins can delete collections' }, { status: 403 });
    }

    const deleted = await WikiCollection.findOneAndDelete({ _id: collectionId, boardId: access.board._id });
    if (!deleted) return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    await Topic.updateMany(
      { boardId: access.board._id, wikiCollectionId: deleted._id },
      { $set: { wikiCollectionId: null } },
    );
    await triggerBoardEvent(access.board._id, EVENTS.WIKI_UPDATED, {});
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting wiki collection:', error);
    return NextResponse.json({ error: 'Failed to delete the collection' }, { status: 500 });
  }
}
