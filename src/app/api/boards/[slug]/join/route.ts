import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import Board from '@/models/Board';
import User from '@/models/User';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await connectDB();
    const { slug } = await params;
    const body = await request.json();
    const { userEmail, password } = body;

    if (!userEmail) {
      return NextResponse.json(
        { error: 'userEmail is required' },
        { status: 400 }
      );
    }

    const board = await Board.findOne({ slug });

    if (!board) {
      return NextResponse.json(
        { error: 'Board not found' },
        { status: 404 }
      );
    }

    const user = await User.findOne({ email: userEmail.toLowerCase() });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Check if user is already a member
    const isMember = board.members.some(
      (memberId) => memberId.toString() === user._id.toString()
    );

    if (isMember) {
      const boardObj = board.toObject();
      return NextResponse.json(
        {
          ...boardObj,
          hasPassword: !!boardObj.password,
          password: undefined,
          alreadyMember: true,
        },
        { status: 200 }
      );
    }

    // If board has password, validate it
    if (board.password) {
      if (!password) {
        return NextResponse.json(
          { error: 'Password is required to join this board', requiresPassword: true },
          { status: 403 }
        );
      }

      const isValidPassword = await bcrypt.compare(password, board.password);

      if (!isValidPassword) {
        return NextResponse.json(
          { error: 'Invalid board password' },
          { status: 401 }
        );
      }
    }

    // Add user to board members
    await Board.findByIdAndUpdate(board._id, {
      $addToSet: { members: user._id },
    });

    // Add board to user's boards list
    await User.findByIdAndUpdate(user._id, {
      $addToSet: { boards: board._id },
    });

    const updatedBoard = await Board.findById(board._id).lean();

    return NextResponse.json(
      {
        ...updatedBoard,
        hasPassword: !!updatedBoard?.password,
        password: undefined,
        joined: true,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error in POST /api/boards/[slug]/join:', error);
    return NextResponse.json(
      { error: 'Failed to join board' },
      { status: 500 }
    );
  }
}
