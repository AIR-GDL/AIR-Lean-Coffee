import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import pusherServer from '@/lib/pusher-server';
import { requireSessionUser } from '@/lib/server/session';
import Board from '@/models/Board';

const PRESENCE_PREFIX = 'presence-lean-coffee-';

/**
 * Authorizes a board presence channel (`presence-lean-coffee-<boardId>`). The
 * user comes from the Better Auth session and must be a member of that board
 * in the database. No other private or presence channel is used.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;
    const me = session.user;

    const params = new URLSearchParams(await request.text());
    const socketId = params.get('socket_id');
    const channelName = params.get('channel_name');
    if (!socketId || !channelName) {
      return NextResponse.json({ error: 'Missing socket_id or channel_name' }, { status: 400 });
    }
    if (!pusherServer) {
      return NextResponse.json({ error: 'Pusher not configured' }, { status: 503 });
    }

    const boardId = channelName.startsWith(PRESENCE_PREFIX) ? channelName.slice(PRESENCE_PREFIX.length) : '';
    if (!mongoose.isValidObjectId(boardId)) {
      return NextResponse.json({ error: 'Unknown channel' }, { status: 403 });
    }

    await connectDB();
    const board = await Board.findById(boardId).select('admins members').lean();
    const isMember =
      Boolean(board) &&
      [...board!.admins, ...board!.members].some((id) => id.equals(me._id));
    if (!isMember) {
      return NextResponse.json({ error: 'Only board members can join this channel' }, { status: 403 });
    }

    const authResponse = pusherServer.authorizeChannel(socketId, channelName, {
      user_id: me.email,
      user_info: { name: me.name || 'Anonymous' },
    });
    return NextResponse.json(authResponse);
  } catch (error) {
    console.error('Pusher auth error:', error);
    return NextResponse.json({ error: 'Failed to authenticate' }, { status: 500 });
  }
}
