const TOKEN_KEY = 'sprintflow_token';

// Empty in local dev (Vite proxies /api). In production it is the Render backend URL.
const API_BASE = import.meta.env.VITE_API_URL ?? '';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) setToken(null);
    const details = body.details ? Object.values(body.details).flat().join(' ') : '';
    throw new ApiError(res.status, details || body.error || 'Request failed');
  }
  return body as T;
}

export type Role = 'ADMIN' | 'PROJECT_MANAGER' | 'DEVELOPER';
export interface User { id: string; name: string; email: string }
export interface Workspace { id: string; name: string; role: Role }
export interface WorkspaceDetail {
  id: string;
  name: string;
  myRole: Role;
  members: (User & { role: Role })[];
}
export interface Project { id: string; name: string; workspaceId: string }
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  position: number;
  assigneeId: string | null;
  creatorId: string;
  assignee: { id: string; name: string } | null;
}