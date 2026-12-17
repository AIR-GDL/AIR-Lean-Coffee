import mongoose from 'mongoose';
import Board from '@/models/Board';
import User from '@/models/User';
import type { AppSessionUser } from '@/lib/server/session';

export type BoardAccess =
  | { error: string; status: number }
  | {
      board: { _id: mongoose.Types.ObjectId; name: string; slug: string };
      requester: { _id: mongoose.Types.ObjectId; name: string; email: string };
      isBoardAdmin: boolean;
    };

export const MAX_EMAIL_DOMAINS = 20;
const EMAIL_DOMAIN_PATTERN = /^[a-z0-9.-]+\.[a-z]{2,}$/;

export type EmailDomainsResult = { domains: string[]; error?: undefined } | { error: string; domains?: undefined };

/**
 * Validates and normalizes a list of email domains from a request body. Domains are
 * lowercased, a leading "@" is stripped, duplicates are removed, and the list is capped.
 */
export function normalizeEmailDomains(input: unknown): EmailDomainsResult {
  if (!Array.isArray(input) || !input.every((item): item is string => typeof item === 'string')) {
    return { error: 'allowedEmailDomains must be an array of domain strings' };
  }

  const domains: string[] = [];
  for (const raw of input) {
    const domain = raw.trim().toLowerCase().replace(/^@+/, '');
    if (!EMAIL_DOMAIN_PATTERN.test(domain)) {
      return { error: 'Each email domain must look like "example.com"' };
    }
    if (!domains.includes(domain)) domains.push(domain);
  }

  if (domains.length > MAX_EMAIL_DOMAINS) {
    return { error: `Use at most ${MAX_EMAIL_DOMAINS} email domains` };
  }

  return { domains };
}

/** Returns the lowercased domain part of an email address, or an empty string when there is none. */
export function getEmailDomain(email: string): string {
  const atIndex = email.lastIndexOf('@');
  if (atIndex === -1) return '';
  return email.slice(atIndex + 1).trim().toLowerCase();
}

/** True when the email is allowed by the domain list. An empty list allows every email. */
export function isEmailDomainAllowed(email: string, allowedDomains: string[]): boolean {
  if (allowedDomains.length === 0) return true;
  return allowedDomains.includes(getEmailDomain(email));
}

interface MembershipSnapshot {
  createdBy: mongoose.Types.ObjectId;
  admins: mongoose.Types.ObjectId[];
  members: mongoose.Types.ObjectId[];
  allowedEmailDomains?: string[];
}

function isListedAdmin(board: MembershipSnapshot, userId: string): boolean {
  return board.admins.some((id) => id.toString() === userId);
}

function isListedMember(board: MembershipSnapshot, userId: string): boolean {
  return isListedAdmin(board, userId) || board.members.some((id) => id.toString() === userId);
}

// Admins and the creator keep access even when the board's domain list would exclude them.
function isAdminOrCreator(board: MembershipSnapshot, userId: string): boolean {
  return isListedAdmin(board, userId) || board.createdBy.toString() === userId;
}

// True when the list is empty, or when the email's domain is on it.
function passesDomainRule(board: MembershipSnapshot, email: string | null): boolean {
  const allowedDomains = board.allowedEmailDomains ?? [];
  if (allowedDomains.length === 0) return true;
  return email !== null && isEmailDomainAllowed(email, allowedDomains);
}

/**
 * True when the user is a member of the board, checked in the database. Admins and the
 * creator are always members. Other members lose access when the board's allowed email
 * domains no longer include their address.
 */
export async function isBoardMember(
  boardId: mongoose.Types.ObjectId | string,
  userId: mongoose.Types.ObjectId | string
): Promise<boolean> {
  const board = await Board.findById(boardId).select('createdBy admins members allowedEmailDomains').lean();
  if (!board) return false;

  const userIdString = userId.toString();
  if (!isListedMember(board, userIdString)) return false;
  if (isAdminOrCreator(board, userIdString)) return true;
  if ((board.allowedEmailDomains ?? []).length === 0) return true;

  const user = await User.findById(userId).select('email').lean();
  return passesDomainRule(board, user?.email ?? null);
}

/** True when the user is listed as an admin of the board, checked in the database. */
export async function isBoardAdmin(
  boardId: mongoose.Types.ObjectId | string,
  userId: mongoose.Types.ObjectId | string
): Promise<boolean> {
  return Boolean(await Board.exists({ _id: boardId, admins: userId }));
}

/**
 * Loads a board by slug and checks that the signed-in user (resolved from the
 * Better Auth session by requireSessionUser) is a member, using the database.
 */
export async function getBoardAccess(slug: string, requester: AppSessionUser): Promise<BoardAccess> {
  const board = await Board.findOne({ slug })
    .select('name slug admins members createdBy allowedEmailDomains')
    .lean();
  if (!board) return { error: 'Board not found', status: 404 };

  const requesterId = requester._id.toString();
  const isAdmin = isListedAdmin(board, requesterId);
  const isMember =
    isAdmin ||
    (isListedMember(board, requesterId) &&
      (isAdminOrCreator(board, requesterId) || passesDomainRule(board, requester.email)));
  if (!isMember) return { error: 'Only board members can do this', status: 403 };

  return { board, requester, isBoardAdmin: isAdmin };
}
