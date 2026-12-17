import { CreateTopicRequest, UpdateTopicRequest, CreateBoardRequest, JoinBoardRequest, User, Topic, Board, BoardAdminSummary, GlobalSettings, WrappedResponse, BoardReport, BoardReportRange, WikiCollection, WikiPage, WikiResponse } from '@/types';

// The server identifies the requester from the Better Auth session cookie, so
// these calls never send the user's email or any identity header.

// Returns the app User for the current Better Auth session, or null when signed out (401).
export async function fetchCurrentUser(): Promise<User | null> {
  const response = await fetch('/api/me', { cache: 'no-store' });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || 'Failed to load current user');
  }

  return response.json();
}

// Board API calls
export async function fetchUserBoards(): Promise<Board[]> {
  const response = await fetch('/api/boards', {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch boards');
  }

  return response.json();
}

export async function createBoard(data: CreateBoardRequest): Promise<Board> {
  const response = await fetch('/api/boards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create board');
  }

  return response.json();
}

export async function fetchBoardBySlug(slug: string): Promise<Board> {
  const response = await fetch(`/api/boards/${slug}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Board not found');
  }

  return response.json();
}

export async function joinBoard(slug: string, data: JoinBoardRequest): Promise<Board & { joined?: boolean; alreadyMember?: boolean }> {
  const response = await fetch(`/api/boards/${slug}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    if (error.requiresPassword) {
      throw new Error('PASSWORD_REQUIRED');
    }
    throw new Error(error.error || 'Failed to join board');
  }

  return response.json();
}

export interface BoardSlugAvailability {
  slug: string;
  isValid: boolean;
  isAvailable: boolean;
  reason?: string;
}

// Checks whether a custom board link can be used. Pass boardId to ignore that board's own link.
export async function checkBoardSlugAvailability(slug: string, boardId?: string): Promise<BoardSlugAvailability> {
  const params = new URLSearchParams({ slug });
  if (boardId) params.set('boardId', boardId);
  const response = await fetch(`/api/boards/slug-availability?${params}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Could not check the board link');
  }

  return response.json();
}

// Updates the board name, its custom link, its "who can join" email domains and/or its password. Only board admins can call this.
// A password of null removes it.
export async function updateBoardSettings(
  slug: string,
  changes: { name?: string; slug?: string; allowedEmailDomains?: string[]; password?: string | null },
): Promise<Board> {
  const response = await fetch(`/api/boards/${slug}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to save board settings');
  }

  return response.json();
}

// Topic API calls
export async function fetchTopics(boardId: string): Promise<Topic[]> {
  const response = await fetch(`/api/topics?boardId=${boardId}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();

    // If user not found (404), redirect to register
    if (response.status === 404) {
      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
      throw new Error('User not found');
    }

    throw new Error(error.error || 'Failed to fetch topics');
  }

  return response.json();
}

export async function createTopic(data: CreateTopicRequest): Promise<Topic> {
  const response = await fetch('/api/topics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create topic');
  }

  return response.json();
}

export async function updateTopic(id: string, data: UpdateTopicRequest): Promise<Topic | { topic: Topic; user: User }> {
  const response = await fetch(`/api/topics/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update topic');
  }

  return response.json();
}

export async function deleteTopic(id: string): Promise<void> {
  const response = await fetch(`/api/topics/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete topic');
  }
}

// Fetch all users
export async function fetchAllUsers(boardId?: string): Promise<User[]> {
  const url = boardId ? `/api/users/all?boardId=${boardId}` : '/api/users/all';
  const response = await fetch(url, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();

    // If user not found (404), redirect to register
    if (response.status === 404) {
      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
      throw new Error('User not found');
    }

    throw new Error(error.error || 'Failed to fetch users');
  }

  return response.json();
}

// Update user role
export async function updateUserName(userId: string, name: string): Promise<User> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update name');
  }

  return response.json();
}

export async function updateUserRole(userId: string, roles: string[]): Promise<User> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roles }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update user role');
  }

  return response.json();
}

// Delete user
export async function deleteUser(userId: string): Promise<void> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete user');
  }
}

// Board admin management
export async function fetchBoardAdmins(
  slug: string,
): Promise<{ admins: BoardAdminSummary[]; candidates: BoardAdminSummary[] }> {
  const response = await fetch(`/api/boards/${slug}/admins`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to load admins');
  }

  return response.json();
}

export async function addBoardAdmin(slug: string, adminEmail: string): Promise<{ message: string }> {
  const response = await fetch(`/api/boards/${slug}/admins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminEmail }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to add admin');
  }

  return response.json();
}

export async function removeBoardAdmin(slug: string, adminEmail: string): Promise<{ message: string }> {
  const response = await fetch(`/api/boards/${slug}/admins`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminEmail }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to remove admin');
  }

  return response.json();
}

// Global settings API calls
export async function getGlobalSettings(): Promise<GlobalSettings> {
  const response = await fetch('/api/global-settings', {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch global settings');
  }

  return response.json();
}

export async function updateGlobalSettings(changes: Partial<GlobalSettings>): Promise<GlobalSettings> {
  const response = await fetch('/api/global-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update global settings');
  }

  return response.json();
}

// Fetch discussion history
export async function fetchDiscussionHistory(boardId: string): Promise<Topic[]> {
  const response = await fetch(`/api/topics/history?boardId=${boardId}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch history');
  }

  return response.json();
}

export async function fetchBoardWrapped(
  slug: string,
  period: { year: number; month: number | null },
): Promise<WrappedResponse> {
  const params = new URLSearchParams({ year: String(period.year) });
  if (period.month) params.set('month', String(period.month));
  const response = await fetch(`/api/boards/${encodeURIComponent(slug)}/wrapped?${params}`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Failed to load the recap');
  }
  return response.json();
}

export async function fetchBoardReport(slug: string, range: BoardReportRange): Promise<BoardReport> {
  const response = await fetch(`/api/boards/${encodeURIComponent(slug)}/report?range=${range}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Failed to load the report');
  }
  return response.json();
}

// Wiki API calls

async function wikiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Wiki request failed');
  }
  return response.json();
}

export function fetchWiki(slug: string) {
  return wikiRequest<WikiResponse>(`/api/boards/${encodeURIComponent(slug)}/wiki`);
}

export function createWikiCollection(slug: string, data: { name: string; description?: string; color?: string }) {
  return wikiRequest<WikiCollection>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateWikiCollection(
  slug: string,
  collectionId: string,
  data: { name?: string; description?: string; color?: string },
) {
  return wikiRequest<WikiCollection>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections/${collectionId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteWikiCollection(slug: string, collectionId: string) {
  return wikiRequest<{ deleted: boolean }>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections/${collectionId}`, {
    method: 'DELETE',
  });
}

export function updateWikiPage(
  slug: string,
  topicId: string,
  data: { collectionId?: string | null; notes?: string },
) {
  return wikiRequest<Pick<WikiPage, 'collectionId' | 'notes' | 'updatedAt' | 'updatedBy'>>(
    `/api/boards/${encodeURIComponent(slug)}/wiki/pages/${topicId}`,
    { method: 'PATCH', body: JSON.stringify(data) },
  );
}

/** Reads a page's title on the server so a link can show friendly display text. */
export async function fetchLinkTitle(url: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: string | null };
    return data.title ?? null;
  } catch {
    return null;
  }
}
