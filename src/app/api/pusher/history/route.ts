import { NextRequest, NextResponse } from 'next/server';
import pusherServer from '@/lib/pusher-server';

const ALLOWED_EVENTS = ['history-updated'];

export async function POST(request: NextRequest) {
  try {
    const { event, data } = await request.json();

    if (typeof event !== 'string' || !ALLOWED_EVENTS.includes(event) || !data) {
      return NextResponse.json(
        { error: 'Invalid event or missing data' },
        { status: 400 }
      );
    }

    // Trigger event to all connected clients
    await pusherServer?.trigger('history', event, data);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Pusher history event error:', error);
    return NextResponse.json(
      { error: 'Failed to trigger history event' },
      { status: 500 }
    );
  }
}
