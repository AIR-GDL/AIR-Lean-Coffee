import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import { CLIENT_EVENTS, MAX_CLIENT_EVENT_BYTES, type RealtimeEvent } from '@/lib/realtime';
import { triggerBoardEvent } from '@/lib/pusher-server';
import Board from '@/models/Board';
import User from '@/models/User';

/**
 * Publishes a client event to one board's channel. The requester must be a
 * member of that board (checked in the database), the event must be on the
 * client allow-list, and the payload must be small.
 */
export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    if (raw.length > MAX_CLIENT_EVENT_BYTES) {
      return NextResponse.json({ error: 'Event payload is too large' }, { status: 413 });
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { eventName, data, boardId, requestedByEmail } = body as Record<string, unknown>;

    if (typeof eventName !== 'string' || !CLIENT_EVENTS.includes(eventName as RealtimeEvent)) {
      return NextResponse.json({ error: 'Invalid event name' }, { status: 400 });
    }
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return NextResponse.json({ error: 'data must be an object' }, { status: 400 });
    }
    if (typeof boardId !== 'string' || !mongoose.isValidObjectId(boardId)) {
      return NextResponse.json({ error: 'A valid boardId is required' }, { status: 400 });
    }
    // sendBeacon cannot set headers, so the body may carry the requester instead.
    const emailSource = request.headers.get('x-requested-by-email') ?? (typeof requestedByEmail === 'string' ? requestedByEmail : '');
    const email = emailSource.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'X-Requested-By-Email header is required' }, { status: 400 });
    }

    await connectDB();
    const [board, requester] = await Promise.all([
      Board.findById(boardId).select('admins members').lean(),
      User.findOne({ email }).select('_id').lean(),
    ]);
    if (!board) return NextResponse.json({ error: 'Board not found' }, { status: 404 });
    const requesterId = requester?._id.toString();
    const isMember =
      Boolean(requesterId) &&
      [...board.admins, ...board.members].some((id) => id.toString() === requesterId);
    if (!isMember) {
      return NextResponse.json({ error: 'Only board members can publish to this board' }, { status: 403 });
    }

    await triggerBoardEvent(boardId, eventName as RealtimeEvent, data);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error in POST /api/pusher/event:', error);
    return NextResponse.json({ error: 'Failed to trigger event' }, { status: 500 });
  }
}
