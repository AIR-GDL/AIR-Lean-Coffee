import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getBoardAccess } from '@/lib/boardAccess';
import { requireSessionUser } from '@/lib/server/session';
import Topic from '@/models/Topic';
import WikiCollection from '@/models/WikiCollection';
import type { WikiCollection as WikiCollectionDto, WikiPage, WikiResponse } from '@/types';

/** The board's knowledge base: its collections and every discussed topic. Members only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await connectDB();
    const { slug } = await params;
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const access = await getBoardAccess(slug, auth.user);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });

    const [collections, topics] = await Promise.all([
      WikiCollection.find({ boardId: access.board._id }).sort({ name: 1 }).lean(),
      Topic.find({ boardId: access.board._id, status: 'discussed' })
        .select('title description links linkTitles author votes createdAt discussedAt totalTimeDiscussed wikiCollectionId wikiNotes wikiUpdatedAt wikiUpdatedBy')
        .sort({ discussedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    const response: WikiResponse = {
      boardName: access.board.name,
      canManageCollections: access.isBoardAdmin,
      collections: collections.map(
        (collection): WikiCollectionDto => ({
          _id: collection._id.toString(),
          name: collection.name,
          description: collection.description ?? '',
          color: collection.color as WikiCollectionDto['color'],
          createdBy: collection.createdBy,
          createdAt: new Date(collection.createdAt).toISOString(),
          updatedAt: new Date(collection.updatedAt).toISOString(),
        }),
      ),
      pages: topics.map(
        (topic): WikiPage => ({
          _id: topic._id.toString(),
          title: topic.title,
          description: topic.description ?? '',
          links: topic.links ?? [],
          linkTitles: topic.linkTitles ?? [],
          author: topic.author,
          votes: topic.votes ?? 0,
          createdAt: new Date(topic.createdAt).toISOString(),
          discussedAt: topic.discussedAt ? new Date(topic.discussedAt).toISOString() : null,
          totalTimeDiscussed: topic.totalTimeDiscussed ?? 0,
          collectionId: topic.wikiCollectionId ? topic.wikiCollectionId.toString() : null,
          notes: topic.wikiNotes ?? '',
          updatedAt: topic.wikiUpdatedAt ? new Date(topic.wikiUpdatedAt).toISOString() : null,
          updatedBy: topic.wikiUpdatedBy ?? null,
        }),
      ),
    };
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error loading wiki:', error);
    return NextResponse.json({ error: 'Failed to load the wiki' }, { status: 500 });
  }
}
