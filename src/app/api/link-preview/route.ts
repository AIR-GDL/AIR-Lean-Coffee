import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { normalizeTopicLink } from '@/lib/topicLinks';
import { fetchLinkTitle } from '@/lib/server/linkPreview';

export const runtime = 'nodejs';

// The browser must not cache responses: a null title would otherwise stick
// for an hour and block the manual "use the page title" retry. The server
// keeps its own in-memory cache.
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/**
 * GET /api/link-preview?url=
 * Returns `{ url, title }` with the page's title, or `title: null` when it
 * can't be read. Only public http(s) pages on the default ports are fetched.
 */
export async function GET(request: NextRequest) {
  try {
    const email = request.headers.get('x-requested-by-email')?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Requester email is required' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const url = normalizeTopicLink(request.nextUrl.searchParams.get('url'));
    if (!url) {
      return NextResponse.json({ error: 'A valid http(s) URL is required' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    await connectDB();
    const isKnownUser = await User.exists({ email });
    if (!isKnownUser) {
      return NextResponse.json({ error: 'Unknown user' }, { status: 403, headers: NO_STORE_HEADERS });
    }

    const title = await fetchLinkTitle(url);
    return NextResponse.json({ url, title }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Error fetching link preview:', error);
    return NextResponse.json({ error: 'Failed to read the link' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
