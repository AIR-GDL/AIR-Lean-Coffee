import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import Topic from '@/models/Topic';
import AppSettings from '@/models/AppSettings';
import User from '@/models/User';
import { REPORT_RANGES, buildBoardReport, type ReportTopic } from '@/lib/boardReport';
import { getMaxRoundSeconds } from '@/lib/discussionTime';
import { findNameByEmail } from '@/lib/server/userNames';
import type { BoardReportRange } from '@/types';
import { findBoardBySlug } from '@/lib/server/boardSlugs';

/**
 * Board activity report for a time range. The requester is the signed-in user from
 * the Better Auth session and must be a member of the board.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await connectDB();
    const { slug } = await params;
    const auth = await requireSessionUser(request);
    if ('response' in auth) return auth.response;
    const me = auth.user;

    const range = (request.nextUrl.searchParams.get('range') ?? '12m') as BoardReportRange;
    if (!REPORT_RANGES.includes(range)) {
      return NextResponse.json({ error: `range must be one of ${REPORT_RANGES.join(', ')}` }, { status: 400 });
    }

    const board = await findBoardBySlug(slug);
    if (!board) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    const memberIds = new Set([...board.admins, ...board.members].map((id) => id.toString()));
    if (!memberIds.has(me._id.toString())) {
      return NextResponse.json({ error: 'Only board members can view reports' }, { status: 403 });
    }

    const [topics, members, settings] = await Promise.all([
      Topic.find({ boardId: board._id })
        .select('title description links author votes votedBy status createdAt discussedAt totalTimeDiscussed')
        .lean(),
      User.find({ _id: { $in: [...memberIds] } }).select('name email').lean(),
      AppSettings.findOne({ boardId: board._id }).select('maxDiscussionMinutes').lean(),
    ]);
    const nameByEmail = await findNameByEmail(
      topics.flatMap((topic) => topic.votedBy ?? []),
      members,
    );
    const maxRoundSeconds = getMaxRoundSeconds(settings?.maxDiscussionMinutes);

    return NextResponse.json(
      buildBoardReport(topics as unknown as ReportTopic[], range, nameByEmail, new Date(), maxRoundSeconds),
    );
  } catch (error) {
    console.error('Error building board report:', error);
    return NextResponse.json({ error: 'Failed to build the report' }, { status: 500 });
  }
}
