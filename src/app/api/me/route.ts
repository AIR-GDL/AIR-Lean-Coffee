import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/session';

// Bridge endpoint: returns the app User for the verified Better Auth session.
export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }

    return NextResponse.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      votesRemaining: user.votesRemaining,
      roles: user.roles,
      boards: user.boards,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('Error in GET /api/me:', error);
    return NextResponse.json({ error: 'Failed to load current user' }, { status: 500 });
  }
}
