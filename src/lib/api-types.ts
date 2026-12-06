import { useAuth as useClerkAuth } from '@clerk/react';

export type Profile = {
  id: string;
  email: string;
  role: 'user' | 'admin';
  daily_limit: number;
  message_count: number;
  messages_reset_at: string;
  own_key_set: boolean;
  /** Admins have no daily message cap. */
  unlimited?: boolean;
  uncensored_mode: boolean;
  aggressive_mode: boolean;
  coding_provider: 'apibook' | 'groq';
  coding_key_set: boolean;
};

export type AppSettings = {
  uncensored_mode: boolean;
  aggressive_mode: boolean;
  groq_key_set: boolean;
  coding_provider: 'apibook' | 'groq';
  coding_key_set: boolean;
  coding_base_url_set: boolean;
};

export type AdminUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
  message_count: number;
  daily_limit: number;
  messages_reset_at: string;
  own_key_set: boolean;
  created_at: string;
};

// Token for API calls; null when signed out or Clerk is not configured yet.
export async function getToken(): Promise<string | null> {
  return null; // replaced by lib/api.ts which uses Clerk directly
}

export function clerkReady(): boolean {
  return !!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
}

export { useClerkAuth };
