import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import pusherServer from '@/lib/pusher-server';
import Board from '@/models/Board';
import User from '@/models/User';

const PRESENCE_PREFIX = 'presence-lean-coffee-';

/**
 * Authorizes a board presence channel (`presence-lean-coffee-<boardId>`). The
 * user comes from the client's `X-User-Info` header and must be a member of
 * that board in the database. No other private or presence channel is used.
 */
export async function POST(request: NextRequest) {
  try {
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

    let info: { email?: unknown; name?: unknown } = {};
    try {
      info = JSON.parse(request.headers.get('x-user-info') ?? '{}');
    } catch {
      // Treated as missing below.
    }
    const email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
    if (!email) {
      return NextResponse.json({ error: 'User info is required' }, { status: 403 });
    }

    await connectDB();
    const [board, user] = await Promise.all([
      Board.findById(boardId).select('admins members').lean(),
      User.findOne({ email }).select('_id name').lean(),
    ]);
    const userId = user?._id.toString();
    const isMember =
      Boolean(board && userId) &&
      [...board!.admins, ...board!.members].some((id) => id.toString() === userId);
    if (!isMember) {
      return NextResponse.json({ error: 'Only board members can join this channel' }, { status: 403 });
    }

    const authResponse = pusherServer.authorizeChannel(socketId, channelName, {
      user_id: email,
      user_info: { name: user!.name || (typeof info.name === 'string' ? info.name : 'Anonymous') },
    });
    return NextResponse.json(authResponse);
  } catch (error) {
    console.error('Pusher auth error:', error);
    return NextResponse.json({ error: 'Failed to authenticate' }, { status: 500 });
  }
}
