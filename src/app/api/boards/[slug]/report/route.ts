import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Board from '@/models/Board';
import Topic from '@/models/Topic';
import User from '@/models/User';
import { REPORT_RANGES, buildBoardReport, type ReportTopic } from '@/lib/boardReport';
import type { BoardReportRange } from '@/types';

/**
 * Board activity report for a time range. The requester is sent in
 * `X-Requested-By-Email` (identity is client-side, see CLAUDE.md) and must be
 * a member of the board.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await connectDB();
    const { slug } = await params;
    const requestedByEmail = request.headers.get('x-requested-by-email')?.trim().toLowerCase();
    if (!requestedByEmail) {
      return NextResponse.json({ error: 'X-Requested-By-Email header is required' }, { status: 400 });
    }

    const range = (request.nextUrl.searchParams.get('range') ?? '12m') as BoardReportRange;
    if (!REPORT_RANGES.includes(range)) {
      return NextResponse.json({ error: `range must be one of ${REPORT_RANGES.join(', ')}` }, { status: 400 });
    }

    const board = await Board.findOne({ slug }).lean();
    if (!board) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    const memberIds = new Set([...board.admins, ...board.members].map((id) => id.toString()));
    const requester = await User.findOne({ email: requestedByEmail }).select('_id').lean();
    if (!requester || !memberIds.has(requester._id.toString())) {
      return NextResponse.json({ error: 'Only board members can view reports' }, { status: 403 });
    }

    const [topics, members] = await Promise.all([
      Topic.find({ boardId: board._id })
        .select('title description links author votes votedBy status createdAt discussedAt totalTimeDiscussed')
        .lean(),
      User.find({ _id: { $in: [...memberIds] } }).select('name email').lean(),
    ]);
    const nameByEmail = new Map(members.map((member) => [member.email.toLowerCase(), member.name]));

    return NextResponse.json(buildBoardReport(topics as unknown as ReportTopic[], range, nameByEmail));
  } catch (error) {
    console.error('Error building board report:', error);
    return NextResponse.json({ error: 'Failed to build the report' }, { status: 500 });
  }
}
