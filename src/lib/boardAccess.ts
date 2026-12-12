import type mongoose from 'mongoose';
import Board from '@/models/Board';
import User from '@/models/User';

export type BoardAccess =
  | { error: string; status: number }
  | {
      board: { _id: mongoose.Types.ObjectId; name: string; slug: string };
      requester: { _id: mongoose.Types.ObjectId; name: string; email: string };
      isBoardAdmin: boolean;
    };

/**
 * Loads a board by slug and checks that the requester (sent by the client in
 * `X-Requested-By-Email`, see CLAUDE.md) is a member, using the database.
 */
export async function getBoardAccess(slug: string, requestedByEmail: string | null | undefined): Promise<BoardAccess> {
  const email = requestedByEmail?.trim().toLowerCase();
  if (!email) return { error: 'X-Requested-By-Email header is required', status: 400 };

  const board = await Board.findOne({ slug }).select('name slug admins members').lean();
  if (!board) return { error: 'Board not found', status: 404 };

  const requester = await User.findOne({ email }).select('name email').lean();
  const requesterId = requester?._id.toString();
  const isBoardAdmin = Boolean(requesterId && board.admins.some((id) => id.toString() === requesterId));
  const isMember = isBoardAdmin || Boolean(requesterId && board.members.some((id) => id.toString() === requesterId));
  if (!requester || !isMember) return { error: 'Only board members can do this', status: 403 };

  return { board, requester, isBoardAdmin };
}
