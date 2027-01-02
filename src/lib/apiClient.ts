/**
 * Same-origin API client talking to Vercel Functions (/api/*) backed by Neon Postgres.
 * Avoids third-party *.supabase.co ISP blocking and works smoothly on Indian mobile networks.
 */
import type { WeaveDatabase } from '../types/domain';
import type { QueueTable } from './offlineQueue';

export interface ApiMemberProfile {
  user_id: string;
  unit_id: string;
  org_name: string;
  invite_code: string;
  username: string;
  role: 'Owner' | 'Helper';
  email: string | null;
  helper_can_view_finance?: boolean;
  helper_can_delete?: boolean;
}

export interface ApiTeamMember {
  id: string;
  username: string;
  role: 'Owner' | 'Helper';
  email: string | null;
  created_at: string;
}

export function isBackendConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  // Unit tests / Playwright Demo Mode explicitly set VITE_DEMO_MODE=true
  if (import.meta.env.VITE_DEMO_MODE === 'true') return false;
  return true;
}

async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10000
): Promise<{ data: T | null; error: string | null; code?: string; status: number }> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      credentials: 'include',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      return {
        data: null,
        error: typeof parsed.error === 'string' ? parsed.error : `Request failed (${res.status})`,
        code: typeof parsed.code === 'string' ? parsed.code : undefined,
        status: res.status,
      };
    }
    return { data: parsed as T, error: null, status: res.status };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      data: null,
      error: isAbort ? 'Network timeout. Please check your connection.' : 'Could not reach server.',
      status: 0,
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function apiGetSession() {
  return fetchJson<{ member: ApiMemberProfile | null }>('/api/auth?action=session', {
    method: 'GET',
  }, 6000);
}

export async function apiSignIn(input: {
  orgCode?: string;
  identifier: string;
  password: string;
}) {
  return fetchJson<{ member: ApiMemberProfile }>('/api/auth?action=signin', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiClaimMigratedAccount(input: {
  orgCode: string;
  username: string;
  email: string;
  newPassword: string;
}) {
  return fetchJson<{ member: ApiMemberProfile }>('/api/auth?action=claim-migrated', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiCreateOrg(input: {
  orgName: string;
  username: string;
  password: string;
  email?: string;
}) {
  return fetchJson<{ member: ApiMemberProfile }>('/api/auth?action=create-org', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiJoinOrg(input: {
  inviteCode: string;
  username: string;
  password: string;
  role: 'Owner' | 'Helper';
  email?: string;
}) {
  return fetchJson<{ member: ApiMemberProfile }>('/api/auth?action=join-org', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiChangePassword(currentPassword: string, newPassword: string) {
  return fetchJson<{ ok: boolean }>('/api/auth?action=change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function apiRotateInviteCode() {
  return fetchJson<{ invite_code: string }>('/api/auth?action=rotate-invite', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function apiGetTeam() {
  return fetchJson<{
    members: ApiTeamMember[];
    helper_can_view_finance: boolean;
    helper_can_delete: boolean;
  }>('/api/auth?action=team', { method: 'GET' });
}

export async function apiUpdatePermissions(input: {
  helper_can_view_finance: boolean;
  helper_can_delete: boolean;
}) {
  return fetchJson<{
    helper_can_view_finance: boolean;
    helper_can_delete: boolean;
  }>('/api/auth?action=update-permissions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiRemoveMember(memberId: string) {
  return fetchJson<{ ok: boolean }>('/api/auth?action=remove-member', {
    method: 'POST',
    body: JSON.stringify({ memberId }),
  });
}

export async function apiSignOut() {
  return fetchJson<{ ok: boolean }>('/api/auth?action=signout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function apiFetchData() {
  return fetchJson<WeaveDatabase>('/api/data', { method: 'GET' }, 12000);
}

export async function apiSyncRecord(input: {
  table: QueueTable;
  operation: 'upsert' | 'insert' | 'delete';
  record_id: string;
  payload: Record<string, unknown>;
}) {
  return fetchJson<{ ok: boolean }>('/api/sync', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
