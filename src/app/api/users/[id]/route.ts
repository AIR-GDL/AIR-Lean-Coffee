import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { requireSessionUser } from '@/lib/server/session';
import User from '@/models/User';
import { EVENTS, triggerBoardEvent } from '@/lib/pusher-server';
import Board from '@/models/Board';

const MAX_NAME_LENGTH = 60;


/** Boards where the user is a member or an admin, to scope user events. */
async function boardIdsOf(userId: mongoose.Types.ObjectId | string) {
  const boards = await Board.find({ $or: [{ members: userId }, { admins: userId }] }).select('_id').lean();
  return boards.map((board) => board._id.toString());
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;
    const me = session.user;

    await connectDB();

    const { id } = await params;
    const body = await request.json();

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: 'A valid user ID is required' },
        { status: 400 }
      );
    }

    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // The requester is the signed-in user, loaded from the database.
    const isRequesterAdmin = me.roles?.includes('admin') ?? false;
    const isSelf = me._id.equals(user._id);

    if (body.name !== undefined) {
      if (!isRequesterAdmin && !isSelf) {
        return NextResponse.json({ error: 'Only admins can rename other participants' }, { status: 403 });
      }
      const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 1 || name.length > MAX_NAME_LENGTH) {
        return NextResponse.json(
          { error: `Name must be between 1 and ${MAX_NAME_LENGTH} characters` },
          { status: 400 }
        );
      }
      user.name = name;
    }

    if (body.roles !== undefined) {
      if (!isRequesterAdmin) {
        return NextResponse.json({ error: 'Only admins can change roles' }, { status: 403 });
      }
      const roles = Array.isArray(body.roles) ? body.roles.filter((role: unknown) => role === 'admin' || role === 'user') : [];
      if (roles.length === 0) {
        return NextResponse.json({ error: 'Roles must include admin or user' }, { status: 400 });
      }
      user.roles = roles;
    }

    await user.save();
    // Strip legacy isAdmin field
    await User.updateOne({ _id: user._id }, { $unset: { isAdmin: '' } });

    await triggerBoardEvent(await boardIdsOf(user._id), EVENTS.USER_UPDATED, { userId: user._id.toString() });

    return NextResponse.json(user, { status: 200 });
  } catch (error) {
    console.error('Error in PATCH /api/users/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to update user', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSessionUser(request);
    if (!session.user) return session.response;
    const me = session.user;

    await connectDB();

    const { id } = await params;

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: 'A valid user ID is required' },
        { status: 400 }
      );
    }

    // Users can remove themselves; removing anyone else needs a global admin.
    const isRequesterAdmin = me.roles?.includes('admin') ?? false;
    const isSelf = me._id.equals(id);
    if (!isSelf && !isRequesterAdmin) {
      return NextResponse.json({ error: 'Only admins can delete other participants' }, { status: 403 });
    }

    // Read the user's boards before the user is gone, to notify them.
    const boardIds = await boardIdsOf(id);
    const result = await User.findByIdAndDelete(id);

    if (!result) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    await triggerBoardEvent(boardIds, EVENTS.USER_DELETED, { userId: id });

    return NextResponse.json(
      { message: 'User deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in DELETE /api/users/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to delete user', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
