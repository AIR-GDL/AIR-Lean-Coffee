import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Board from '@/models/Board';
import Topic from '@/models/Topic';
import User from '@/models/User';
import { buildWrapped, getPeriodLabel, getPeriodRange, type WrappedTopic } from '@/lib/wrapped';
import type { WrappedResponse } from '@/types';

const MIN_YEAR = 2020;

/**
 * Recap of a board for a year or a month, plus the requester's own stats.
 * The requester is sent in `X-Requested-By-Email` (identity is client-side,
 * see CLAUDE.md) and must be a member of the board.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await connectDB();
    const { slug } = await params;
    const requestedByEmail = request.headers.get('x-requested-by-email')?.trim().toLowerCase();
    if (!requestedByEmail) {
      return NextResponse.json({ error: 'X-Requested-By-Email header is required' }, { status: 400 });
    }

    const searchParams = request.nextUrl.searchParams;
    const year = Number(searchParams.get('year'));
    const monthParam = searchParams.get('month');
    const month = monthParam ? Number(monthParam) : null;
    const maxYear = new Date().getUTCFullYear() + 1;
    if (!Number.isInteger(year) || year < MIN_YEAR || year > maxYear) {
      return NextResponse.json({ error: `year must be between ${MIN_YEAR} and ${maxYear}` }, { status: 400 });
    }
    if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) {
      return NextResponse.json({ error: 'month must be between 1 and 12' }, { status: 400 });
    }

    const board = await Board.findOne({ slug }).lean();
    if (!board) {
      return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    }

    const requester = await User.findOne({ email: requestedByEmail }).select('name email').lean();
    const memberIds = new Set([...board.admins, ...board.members].map((id) => id.toString()));
    if (!requester || !memberIds.has(requester._id.toString())) {
      return NextResponse.json({ error: 'Only board members can view the recap' }, { status: 403 });
    }

    const period = { year, month };
    const { start, end } = getPeriodRange(period);
    const [topics, members] = await Promise.all([
      Topic.find({
        boardId: board._id,
        $or: [{ createdAt: { $gte: start, $lt: end } }, { discussedAt: { $gte: start, $lt: end } }],
      })
        .select('title description links author votes votedBy createdAt discussedAt totalTimeDiscussed')
        .lean(),
      User.find({ _id: { $in: [...memberIds] } }).select('name email').lean(),
    ]);

    const nameByEmail = new Map(members.map((member) => [member.email.toLowerCase(), member.name]));
    const stats = buildWrapped(topics as unknown as WrappedTopic[], period, requester, nameByEmail);

    const response: WrappedResponse = {
      boardName: board.name,
      period: { year, month, label: getPeriodLabel(period) },
      ...stats,
    };
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error building wrapped:', error);
    return NextResponse.json({ error: 'Failed to build the recap' }, { status: 500 });
  }
}
