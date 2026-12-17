import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import mongoose from 'mongoose';

const bugReportSchema = new mongoose.Schema({
  type: { type: String, enum: ['bug', 'idea', 'other'], default: 'bug' },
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

/**
 * Edits a feedback report. Global admins can change any field. A reporter can change only
 * the title and description of their own report while it is still open.
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    await connectDB();
    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Bug report not found' }, { status: 404 });
    }

    const body = await request.json();
    const existingBug = await BugReport.findById(id);
    if (!existingBug) {
      return NextResponse.json(
        { error: 'Bug report not found' },
        { status: 404 }
      );
    }

    const isGlobalAdmin = session.user.roles?.includes('admin') ?? false;
    const isOwnOpenReport = existingBug.userEmail === session.user.email && existingBug.status === 'open';

    if (!isGlobalAdmin && !isOwnOpenReport) {
      return NextResponse.json(
        { error: 'Only admins can edit this report' },
        { status: 403 }
      );
    }

    // Reporters edit only the text of their own open report. Status and severity stay as they are.
    if (!isGlobalAdmin) {
      if (!body.title || !body.description) {
        return NextResponse.json(
          { error: 'Missing required fields' },
          { status: 400 }
        );
      }

      const reporterBug = await BugReport.findByIdAndUpdate(
        id,
        { title: String(body.title).trim(), description: String(body.description).trim() },
        { returnDocument: 'after', runValidators: true }
      );

      return NextResponse.json(
        {
          data: reporterBug,
          message: 'Bug report updated successfully',
        },
        { status: 200 }
      );
    }

    // Validate required fields
    if (!body.title || !body.description || !body.status) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Severity only applies to bug reports; idea and other feedback may omit it
    const isBugReport = existingBug.type === 'bug' || body.type === 'bug' || !existingBug.type;
    if (isBugReport && !body.severity) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate enums
    if (body.severity && !['low', 'medium', 'high'].includes(body.severity)) {
      return NextResponse.json(
        { error: 'Invalid severity level' },
        { status: 400 }
      );
    }

    if (!['open', 'in-progress', 'resolved'].includes(body.status)) {
      return NextResponse.json(
        { error: 'Invalid status' },
        { status: 400 }
      );
    }

    const updatedBug = await BugReport.findByIdAndUpdate(
      id,
      {
        title: body.title.trim(),
        description: body.description.trim(),
        ...(body.severity ? { severity: body.severity } : {}),
        status: body.status,
      },
      { returnDocument: 'after' }
    );

    if (!updatedBug) {
      return NextResponse.json(
        { error: 'Bug report not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        data: updatedBug,
        message: 'Bug report updated successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error updating bug report:', error);
    return NextResponse.json(
      { error: 'Failed to update bug report' },
      { status: 500 }
    );
  }
}

/** Deletes a feedback report. Only global admins can delete. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;

    if (!(session.user.roles?.includes('admin') ?? false)) {
      return NextResponse.json(
        { error: 'Only admins can delete reports' },
        { status: 403 }
      );
    }

    await connectDB();
    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Bug report not found' }, { status: 404 });
    }

    const deletedBug = await BugReport.findByIdAndDelete(id);

    if (!deletedBug) {
      return NextResponse.json(
        { error: 'Bug report not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        message: 'Bug report deleted successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting bug report:', error);
    return NextResponse.json(
      { error: 'Failed to delete bug report' },
      { status: 500 }
    );
  }
}
