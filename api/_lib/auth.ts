import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { getSql } from './db.js';

export const SESSION_COOKIE_NAME = 'weave_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface SessionPayload {
  userId: string;
  exp: number; // unix seconds
}

export interface AuthMember {
  user_id: string;
  unit_id: string;
  org_name: string;
  invite_code: string;
  username: string;
  role: 'Owner' | 'Helper';
  email: string | null;
  helper_can_view_finance: boolean;
  helper_can_delete: boolean;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SESSION_SECRET environment variable must be at least 16 characters');
  }
  return secret;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export function generateInviteCode(): string {
  const bytes = randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += INVITE_CHARS[bytes[i] % INVITE_CHARS.length];
  }
  return out;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(userId: string): string {
  const payload: SessionPayload = {
    userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as SessionPayload;
    if (!parsed.userId || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookie(req: Request, name: string): string | null {
  const header = req.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(token: string): string {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const secure = isProd ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
}

export function buildClearSessionCookie(): string {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const secure = isProd ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export async function getMemberByUserId(userId: string): Promise<AuthMember | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT
      m.auth_user_id AS user_id,
      m.unit_id,
      u.name AS org_name,
      u.invite_code,
      m.username,
      m.role,
      m.email,
      COALESCE(u.helper_can_view_finance, false) AS helper_can_view_finance,
      COALESCE(u.helper_can_delete, false) AS helper_can_delete
    FROM public.unit_members m
    JOIN public.units u ON u.id = m.unit_id
    WHERE m.auth_user_id = ${userId}
      AND m.deleted_at IS NULL
      AND u.deleted_at IS NULL
    LIMIT 1
  `) as AuthMember[];
  return rows[0] ?? null;
}

export async function requireSession(req: Request): Promise<AuthMember | null> {
  const token = parseCookie(req, SESSION_COOKIE_NAME);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  return getMemberByUserId(payload.userId);
}

export function json(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders ?? {}),
    },
  });
}
