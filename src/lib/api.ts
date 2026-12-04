import { useAuth as useClerkAuth } from '@clerk/clerk-react';
import type { Profile, AppSettings, AdminUser } from './api-types';

async function api<T>(path: string, options: RequestInit & { token?: string | null } = {}): Promise<T> {
  const { token, ...init } = options;
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error ?? `Request failed (${res.status})`) as Error & { body?: unknown; status?: number };
    err.body = body;
    err.status = res.status;
    throw err;
  }
  return body as T;
}

export { api };
export type { Profile, AppSettings, AdminUser };

export async function syncUser(token: string, email: string): Promise<Profile> {
  return api<Profile>('/api/users/sync', { method: 'POST', token, body: JSON.stringify({ email }) });
}

export async function fetchMe(token: string): Promise<Profile> {
  return api<Profile>('/api/users/me', { method: 'GET', token });
}

export async function saveOwnKey(token: string, key: string): Promise<Profile> {
  return api<Profile>('/api/users/me', { method: 'PATCH', token, body: JSON.stringify({ own_groq_key: key }) });
}

export async function fetchSettings(token: string): Promise<AppSettings> {
  return api<AppSettings>('/api/admin/settings', { method: 'GET', token });
}
