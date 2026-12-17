import { CreateUserRequest, CreateTopicRequest, UpdateTopicRequest, CreateBoardRequest, JoinBoardRequest, User, Topic, Board, BoardAdminSummary, GlobalSettings, WrappedResponse, BoardReport, BoardReportRange, WikiCollection, WikiPage, WikiResponse } from '@/types';

// User API calls
export async function createOrGetUser(data: CreateUserRequest): Promise<User> {
  const response = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create/get user');
  }

  return response.json();
}

// Board API calls
export async function fetchUserBoards(email: string): Promise<Board[]> {
  const response = await fetch(`/api/boards?email=${encodeURIComponent(email)}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch boards');
  }

  return response.json();
}

export async function createBoard(data: CreateBoardRequest & { userEmail: string }): Promise<Board> {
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

export async function joinBoard(slug: string, data: JoinBoardRequest & { userEmail: string }): Promise<Board & { joined?: boolean; alreadyMember?: boolean }> {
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
    
    // If user not found (404), clear session and redirect to register
    if (response.status === 404) {
      if (typeof window !== 'undefined') {
        // Clear session storage
        sessionStorage.removeItem('lean-coffee-user');
        sessionStorage.removeItem('lean-coffee-session');
        // Redirect to register
        window.location.href = '/';
      }
      throw new Error('User not found');
    }
    
    throw new Error(error.error || 'Failed to fetch users');
  }

  const users = await response.json();
  
  // Check if current user exists in the list
  if (typeof window !== 'undefined') {
    const currentUserStr = sessionStorage.getItem('lean-coffee-user');
    if (currentUserStr) {
      try {
        const currentUser = JSON.parse(currentUserStr);
        const userExists = users.some((u: User) => u.email === currentUser.email);
        
        // If current user doesn't exist in the list, they were deleted
        if (!userExists) {
          // Clear session storage
          sessionStorage.removeItem('lean-coffee-user');
          sessionStorage.removeItem('lean-coffee-session');
          // Redirect to register
          window.location.href = '/';
          throw new Error('Current user not found in users list');
        }
      } catch (error) {
        // If error parsing, clear and redirect
        if (error instanceof Error && error.message !== 'Current user not found in users list') {
          sessionStorage.removeItem('lean-coffee-user');
          sessionStorage.removeItem('lean-coffee-session');
          window.location.href = '/';
        }
        throw error;
      }
    }
  }

  return users;
}

// Update user role
export async function updateUserName(userId: string, name: string, requestedByEmail: string): Promise<User> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Requested-By-Email': requestedByEmail },
    body: JSON.stringify({ name }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update name');
  }

  return response.json();
}

export async function updateUserRole(userId: string, roles: string[], requestedByEmail: string): Promise<User> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Requested-By-Email': requestedByEmail },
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
  requestedByEmail: string,
): Promise<{ admins: BoardAdminSummary[]; candidates: BoardAdminSummary[] }> {
  const response = await fetch(`/api/boards/${slug}/admins`, {
    headers: { 'X-Requested-By-Email': requestedByEmail },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to load admins');
  }

  return response.json();
}

export async function addBoardAdmin(slug: string, adminEmail: string, requestedByEmail: string): Promise<{ message: string }> {
  const response = await fetch(`/api/boards/${slug}/admins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminEmail, requestedByEmail }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to add admin');
  }

  return response.json();
}

export async function removeBoardAdmin(slug: string, adminEmail: string, requestedByEmail: string): Promise<{ message: string }> {
  const response = await fetch(`/api/boards/${slug}/admins`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminEmail, requestedByEmail }),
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

export async function updateGlobalSettings(requestedByEmail: string, changes: Partial<GlobalSettings>): Promise<GlobalSettings> {
  const response = await fetch('/api/global-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...changes, requestedByEmail }),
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
  requestedByEmail: string,
): Promise<WrappedResponse> {
  const params = new URLSearchParams({ year: String(period.year) });
  if (period.month) params.set('month', String(period.month));
  const response = await fetch(`/api/boards/${encodeURIComponent(slug)}/wrapped?${params}`, {
    headers: { 'X-Requested-By-Email': requestedByEmail },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Failed to load the recap');
  }
  return response.json();
}

export async function fetchBoardReport(slug: string, range: BoardReportRange, requestedByEmail: string): Promise<BoardReport> {
  const response = await fetch(`/api/boards/${encodeURIComponent(slug)}/report?range=${range}`, {
    headers: { 'X-Requested-By-Email': requestedByEmail },
    cache: 'no-store',
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Failed to load the report');
  }
  return response.json();
}

// Wiki API calls

async function wikiRequest<T>(url: string, requestedByEmail: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Requested-By-Email': requestedByEmail, ...init?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Wiki request failed');
  }
  return response.json();
}

export function fetchWiki(slug: string, requestedByEmail: string) {
  return wikiRequest<WikiResponse>(`/api/boards/${encodeURIComponent(slug)}/wiki`, requestedByEmail);
}

export function createWikiCollection(slug: string, data: { name: string; description?: string; color?: string }, requestedByEmail: string) {
  return wikiRequest<WikiCollection>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections`, requestedByEmail, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateWikiCollection(
  slug: string,
  collectionId: string,
  data: { name?: string; description?: string; color?: string },
  requestedByEmail: string,
) {
  return wikiRequest<WikiCollection>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections/${collectionId}`, requestedByEmail, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteWikiCollection(slug: string, collectionId: string, requestedByEmail: string) {
  return wikiRequest<{ deleted: boolean }>(`/api/boards/${encodeURIComponent(slug)}/wiki/collections/${collectionId}`, requestedByEmail, {
    method: 'DELETE',
  });
}

export function updateWikiPage(
  slug: string,
  topicId: string,
  data: { collectionId?: string | null; notes?: string },
  requestedByEmail: string,
) {
  return wikiRequest<Pick<WikiPage, 'collectionId' | 'notes' | 'updatedAt' | 'updatedBy'>>(
    `/api/boards/${encodeURIComponent(slug)}/wiki/pages/${topicId}`,
    requestedByEmail,
    { method: 'PATCH', body: JSON.stringify(data) },
  );
}

/** Reads a page's title on the server so a link can show friendly display text. */
export async function fetchLinkTitle(url: string, requestedByEmail: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, {
      headers: { 'X-Requested-By-Email': requestedByEmail },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: string | null };
    return data.title ?? null;
  } catch {
    return null;
  }
}
