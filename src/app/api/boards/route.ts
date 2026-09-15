import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import Board from '@/models/Board';
import User from '@/models/User';
import AppSettings from '@/models/AppSettings';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json(
        { error: 'Email query parameter is required' },
        { status: 400 }
      );
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const boards = await Board.find({ _id: { $in: user.boards } })
      .sort({ updatedAt: -1 })
      .lean();

    const sanitized = boards.map((board) => ({
      ...board,
      hasPassword: !!board.password,
      password: undefined,
    }));

    return NextResponse.json(sanitized, { status: 200 });
  } catch (error) {
    console.error('Error in GET /api/boards:', error);
    return NextResponse.json(
      { error: 'Failed to fetch boards' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { name, password, userEmail } = body;

    if (!name || !userEmail) {
      return NextResponse.json(
        { error: 'Board name and userEmail are required' },
        { status: 400 }
      );
    }

    const user = await User.findOne({ email: userEmail.toLowerCase() });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    let hashedPassword: string | undefined;
    if (password && password.trim()) {
      hashedPassword = await bcrypt.hash(password.trim(), 10);
    }

    const board = await Board.create({
      name: name.trim(),
      password: hashedPassword,
      createdBy: user._id,
      admins: [user._id],
      members: [user._id],
    });

    // Add board to user's boards list
    await User.findByIdAndUpdate(user._id, {
      $addToSet: { boards: board._id },
    });

    // Create default settings for the board
    await AppSettings.create({
      boardId: board._id,
    });

    const boardResponse = board.toObject();
    return NextResponse.json(
      {
        ...boardResponse,
        hasPassword: !!boardResponse.password,
        password: undefined,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in POST /api/boards:', error);
    return NextResponse.json(
      { error: 'Failed to create board', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
