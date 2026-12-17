import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import mongoose from 'mongoose';

const FEEDBACK_TYPES = ['bug', 'idea', 'other'] as const;

const bugReportSchema = new mongoose.Schema({
  type: { type: String, enum: FEEDBACK_TYPES, default: 'bug' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  severity: { type: String, enum: ['low', 'medium', 'high'], required: true },
  timestamp: { type: String },
  userAgent: { type: String },
  userName: { type: String },
  userEmail: { type: String },
  status: { type: String, enum: ['open', 'in-progress', 'resolved'], default: 'open' },
  createdAt: { type: Date, default: Date.now },
});

const BugReport = mongoose.models.BugReport || mongoose.model('BugReport', bugReportSchema);

export async function POST(request: NextRequest) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();
    const body = await request.json();

    const type = body.type ?? 'bug';

    // Validate feedback type
    if (!FEEDBACK_TYPES.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid feedback type' },
        { status: 400 }
      );
    }

    const isBug = type === 'bug';

    // Validate required fields (severity only applies to bugs)
    if (!body.title || !body.description || (isBug && !body.severity)) {
      return NextResponse.json(
        { error: isBug ? 'Missing required fields: title, description, severity' : 'Missing required fields: title, description' },
        { status: 400 }
      );
    }

    // Validate severity for bugs; ideas and other feedback are stored as low
    if (isBug && !['low', 'medium', 'high'].includes(body.severity)) {
      return NextResponse.json(
        { error: 'Invalid severity level' },
        { status: 400 }
      );
    }

    const bugReport = new BugReport({
      type,
      title: body.title.trim(),
      description: body.description.trim(),
      severity: isBug ? body.severity : 'low',
      timestamp: body.timestamp || new Date().toISOString(),
      userAgent: body.userAgent || '',
      // The reporter is the signed-in user, never the name or email sent by the browser.
      userName: session.user.name,
      userEmail: session.user.email,
      status: 'open',
    });

    const savedReport = await bugReport.save();

    return NextResponse.json(
      {
        data: savedReport,
        message: 'Bug report submitted successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error submitting bug report:', error);
    return NextResponse.json(
      { error: 'Failed to submit bug report' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();

    // Global admins see every report. Everyone else sees only the reports they submitted.
    const isGlobalAdmin = session.user.roles?.includes('admin') ?? false;
    const filter = isGlobalAdmin ? {} : { userEmail: session.user.email };

    const bugs = await BugReport.find(filter)
      .sort({ createdAt: -1 })
      .limit(50);

    return NextResponse.json(
      {
        data: bugs,
        message: 'Bug reports retrieved successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error retrieving bug reports:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve bug reports' },
      { status: 500 }
    );
  }
}
