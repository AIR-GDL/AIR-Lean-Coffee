import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { auth } from '@/lib/auth';
import User from '@/models/User';

async function findAppUserByEmail(email: string) {
  await connectDB();

  return User.findOne({ email: email.trim().toLowerCase() }).lean();
}

export type AppSessionUser = NonNullable<Awaited<ReturnType<typeof findAppUserByEmail>>>;

type RequireSessionUserResult =
  | { user: AppSessionUser; response?: undefined }
  | { user?: undefined; response: NextResponse };

// Resolves the app User for a verified Better Auth session. Returns null when signed out or unverified.
export async function getSessionUser(request: Request | Headers): Promise<AppSessionUser | null> {
  const headers = request instanceof Headers ? request : request.headers;
  const session = await auth.api.getSession({ headers });

  if (!session || !session.user.emailVerified) {
    return null;
  }

  return findAppUserByEmail(session.user.email);
}

// Route helper for later phases. Returns the signed-in user, or a 401 response to send back.
export async function requireSessionUser(request: Request | Headers): Promise<RequireSessionUserResult> {
  const user = await getSessionUser(request);

  if (!user) {
    return {
      response: NextResponse.json({ error: 'Not signed in' }, { status: 401 }),
    };
  }

  return { user };
}
