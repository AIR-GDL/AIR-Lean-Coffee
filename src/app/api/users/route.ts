import { NextResponse } from 'next/server';

// Users are created by Better Auth sign-up, never by a name and email sent here.
export async function POST() {
  return NextResponse.json({ error: 'Sign in with your account' }, { status: 410 });
}
