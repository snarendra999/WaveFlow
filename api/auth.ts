import { getSql } from './_lib/db.js';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  generateInviteCode,
  getMemberByUserId,
  hashPassword,
  json,
  requireSession,
  signSessionToken,
  verifyPassword,
} from './_lib/auth.js';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

function actionOf(req: Request): string {
  return (new URL(req.url).searchParams.get('action') ?? '').trim().toLowerCase();
}

export async function GET(req: Request): Promise<Response> {
  const action = actionOf(req);
  if (action === 'team') {
    try {
      const member = await requireSession(req);
      if (!member) return json({ error: 'Unauthorized' }, 401);
      if (member.role !== 'Owner') {
        return json({ error: 'Only the Owner can view team settings.' }, 403);
      }
      const sql = getSql();
      const rows = (await sql`
        SELECT id, username, role, email, created_at
        FROM public.unit_members
        WHERE unit_id = ${member.unit_id} AND deleted_at IS NULL
        ORDER BY role DESC, created_at ASC
      `) as Array<{ id: string; username: string; role: string; email: string | null; created_at: string }>;
      return json({
        members: rows,
        helper_can_view_finance: member.helper_can_view_finance,
        helper_can_delete: member.helper_can_delete,
      });
    } catch (err) {
      console.error('auth team error:', err);
      return json({ error: 'Could not load team' }, 500);
    }
  }
  if (action !== 'session') {
    return json({ error: 'Unknown action' }, 400);
  }
  try {
    const member = await requireSession(req);
    if (!member) {
      return json({ member: null });
    }
    return json({ member });
  } catch (err) {
    console.error('auth session error:', err);
    return json({ error: 'Could not verify session' }, 500);
  }
}

export async function POST(req: Request): Promise<Response> {
  const action = actionOf(req);
  let body: Record<string, unknown> = {};
  try {
    const text = await req.text();
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  try {
    const sql = getSql();

    if (action === 'signout') {
      return json({ ok: true }, 200, { 'Set-Cookie': buildClearSessionCookie() });
    }

    if (action === 'signin') {
      const orgCode = String(body.orgCode ?? '').trim().toUpperCase();
      const identifier = String(body.identifier ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');

      if (!identifier || !password) {
        return json({ error: 'Please enter both username/email and password.' }, 400);
      }

      let rows: Array<{
        user_id: string;
        email: string | null;
        password_hash: string | null;
        is_migrated: boolean;
      }> = [];

      if (identifier.includes('@')) {
        rows = (await sql`
          SELECT au.id AS user_id, au.email, au.password_hash, au.is_migrated
          FROM public.app_users au
          WHERE lower(au.email) = ${identifier}
          LIMIT 1
        `) as typeof rows;
      } else {
        if (!orgCode) {
          return json({ error: 'Organization code is required for username sign in.' }, 400);
        }
        rows = (await sql`
          SELECT au.id AS user_id, au.email, au.password_hash, au.is_migrated
          FROM public.unit_members m
          JOIN public.units u ON u.id = m.unit_id
          JOIN public.app_users au ON au.id = m.auth_user_id
          WHERE upper(u.invite_code) = ${orgCode}
            AND u.deleted_at IS NULL
            AND lower(m.username) = ${identifier}
            AND m.deleted_at IS NULL
          LIMIT 1
        `) as typeof rows;
      }

      const user = rows[0];
      if (!user) {
        return json({ error: 'Invalid organization code, username, or password.' }, 401);
      }

      if (!user.password_hash && user.is_migrated) {
        return json(
          {
            error: 'Account moved to fast server. Please set a new password once to continue.',
            code: 'MIGRATED_CLAIM_REQUIRED',
          },
          403
        );
      }

      if (!user.password_hash || !verifyPassword(password, user.password_hash)) {
        return json({ error: 'Invalid organization code, username, or password.' }, 401);
      }

      const member = await getMemberByUserId(user.user_id);
      if (!member) {
        return json({ error: 'No active organization membership found.' }, 403);
      }

      const token = signSessionToken(user.user_id);
      return json({ member }, 200, { 'Set-Cookie': buildSessionCookie(token) });
    }

    if (action === 'claim-migrated') {
      const orgCode = String(body.orgCode ?? '').trim().toUpperCase();
      const username = String(body.username ?? '').trim().toLowerCase();
      const email = String(body.email ?? '').trim().toLowerCase();
      const newPassword = String(body.newPassword ?? '');

      if (!orgCode || !username || !email) {
        return json({ error: 'Enter Organization Code, username, and registered email.' }, 400);
      }
      if (newPassword.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }

      const rows = (await sql`
        SELECT au.id AS user_id
        FROM public.unit_members m
        JOIN public.units u ON u.id = m.unit_id
        JOIN public.app_users au ON au.id = m.auth_user_id
        WHERE upper(u.invite_code) = ${orgCode}
          AND u.deleted_at IS NULL
          AND lower(m.username) = ${username}
          AND lower(COALESCE(au.email, '')) = ${email}
          AND m.deleted_at IS NULL
          AND au.is_migrated = true
          AND au.password_hash IS NULL
        LIMIT 1
      `) as Array<{ user_id: string }>;

      const match = rows[0];
      if (!match) {
        return json(
          { error: 'Details did not match an unclaimed migrated account.' },
          403
        );
      }

      const hash = hashPassword(newPassword);
      const updated = (await sql`
        UPDATE public.app_users
        SET password_hash = ${hash}, is_migrated = false, updated_at = now()
        WHERE id = ${match.user_id} AND password_hash IS NULL
        RETURNING id
      `) as Array<{ id: string }>;

      if (!updated[0]) {
        return json({ error: 'Password was already set. Please sign in normally.' }, 409);
      }

      const member = await getMemberByUserId(match.user_id);
      const token = signSessionToken(match.user_id);
      return json({ member }, 200, { 'Set-Cookie': buildSessionCookie(token) });
    }

    if (action === 'create-org') {
      const orgName = String(body.orgName ?? '').trim();
      const username = String(body.username ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const rawEmail = String(body.email ?? '').trim().toLowerCase();
      const email = rawEmail.includes('@') ? rawEmail : null;

      if (orgName.length < 2) {
        return json({ error: 'Organization name must be at least 2 characters.' }, 400);
      }
      if (!USERNAME_RE.test(username)) {
        return json(
          { error: 'Username must be 3–30 lowercase letters, numbers, dot, underscore, or hyphen.' },
          400
        );
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }

      if (email) {
        const existingEmail = (await sql`
          SELECT id FROM public.app_users WHERE lower(email) = ${email} LIMIT 1
        `) as Array<{ id: string }>;
        if (existingEmail.length > 0) {
          return json({ error: 'That email is already registered. Please sign in instead.' }, 409);
        }
      }

      let inviteCode = '';
      for (let i = 0; i < 8; i++) {
        const candidate = generateInviteCode();
        const clash = (await sql`
          SELECT id FROM public.units WHERE upper(invite_code) = ${candidate} AND deleted_at IS NULL LIMIT 1
        `) as Array<{ id: string }>;
        if (clash.length === 0) {
          inviteCode = candidate;
          break;
        }
      }
      if (!inviteCode) {
        return json({ error: 'Could not generate invite code. Please try again.' }, 500);
      }

      const pwdHash = hashPassword(password);
      const userRows = (await sql`
        INSERT INTO public.app_users (email, password_hash, is_migrated)
        VALUES (${email}, ${pwdHash}, false)
        RETURNING id
      `) as Array<{ id: string }>;
      const userId = userRows[0].id;

      const unitRows = (await sql`
        INSERT INTO public.units (auth_user_id, name, invite_code, default_language)
        VALUES (${userId}, ${orgName}, ${inviteCode}, 'te')
        RETURNING id
      `) as Array<{ id: string }>;
      const unitId = unitRows[0].id;

      await sql`
        INSERT INTO public.unit_members (unit_id, auth_user_id, username, email, role)
        VALUES (${unitId}, ${userId}, ${username}, ${email}, 'Owner')
      `;

      const member = await getMemberByUserId(userId);
      const token = signSessionToken(userId);
      return json({ member }, 201, { 'Set-Cookie': buildSessionCookie(token) });
    }

    if (action === 'join-org') {
      const inviteCode = String(body.inviteCode ?? '').trim().toUpperCase();
      const username = String(body.username ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      // Security (QA-001): invite-code self-signup is Helper-only; Owner promotion requires an explicit admin flow.
      const role = 'Helper' as const;
      const rawEmail = String(body.email ?? '').trim().toLowerCase();
      const email = rawEmail.includes('@') ? rawEmail : null;

      if (inviteCode.length < 4) {
        return json({ error: 'Please enter a valid organization invite code.' }, 400);
      }
      if (!USERNAME_RE.test(username)) {
        return json(
          { error: 'Username must be 3–30 lowercase letters, numbers, dot, underscore, or hyphen.' },
          400
        );
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }

      const unitRows = (await sql`
        SELECT id, name, invite_code FROM public.units
        WHERE upper(invite_code) = ${inviteCode} AND deleted_at IS NULL
        LIMIT 1
      `) as Array<{ id: string; name: string; invite_code: string }>;
      const unit = unitRows[0];
      if (!unit) {
        return json({ error: 'Invalid organization code.' }, 404);
      }

      const taken = (await sql`
        SELECT id FROM public.unit_members
        WHERE unit_id = ${unit.id} AND lower(username) = ${username} AND deleted_at IS NULL
        LIMIT 1
      `) as Array<{ id: string }>;
      if (taken.length > 0) {
        return json({ error: 'Username is already taken in this organization.' }, 409);
      }

      if (email) {
        const existingEmail = (await sql`
          SELECT id FROM public.app_users WHERE lower(email) = ${email} LIMIT 1
        `) as Array<{ id: string }>;
        if (existingEmail.length > 0) {
          return json({ error: 'That email is already registered.' }, 409);
        }
      }

      const pwdHash = hashPassword(password);
      const userRows = (await sql`
        INSERT INTO public.app_users (email, password_hash, is_migrated)
        VALUES (${email}, ${pwdHash}, false)
        RETURNING id
      `) as Array<{ id: string }>;
      const userId = userRows[0].id;

      await sql`
        INSERT INTO public.unit_members (unit_id, auth_user_id, username, email, role)
        VALUES (${unit.id}, ${userId}, ${username}, ${email}, ${role})
      `;

      const member = await getMemberByUserId(userId);
      const token = signSessionToken(userId);
      return json({ member }, 201, { 'Set-Cookie': buildSessionCookie(token) });
    }

    if (action === 'change-password') {
      const member = await requireSession(req);
      if (!member) return json({ error: 'Unauthorized' }, 401);
      const currentPassword = String(body.currentPassword ?? '');
      const newPassword = String(body.newPassword ?? '');
      if (!currentPassword) {
        return json({ error: 'Please enter your current password.' }, 400);
      }
      if (newPassword.length < 6) {
        return json({ error: 'New password must be at least 6 characters.' }, 400);
      }
      const userRows = (await sql`
        SELECT password_hash FROM public.app_users WHERE id = ${member.user_id} LIMIT 1
      `) as Array<{ password_hash: string | null }>;
      const existingHash = userRows[0]?.password_hash ?? null;
      if (!existingHash || !verifyPassword(currentPassword, existingHash)) {
        return json({ error: 'Current password is incorrect.' }, 403);
      }
      const pwdHash = hashPassword(newPassword);
      await sql`
        UPDATE public.app_users
        SET password_hash = ${pwdHash}, is_migrated = false, updated_at = now()
        WHERE id = ${member.user_id}
      `;
      return json({ ok: true });
    }

    if (action === 'rotate-invite') {
      const member = await requireSession(req);
      if (!member) return json({ error: 'Unauthorized' }, 401);
      if (member.role !== 'Owner') {
        return json({ error: 'Only an Owner can rotate the invite code.' }, 403);
      }
      let newCode = '';
      for (let i = 0; i < 8; i++) {
        const candidate = generateInviteCode();
        const clash = (await sql`
          SELECT id FROM public.units WHERE upper(invite_code) = ${candidate} AND deleted_at IS NULL LIMIT 1
        `) as Array<{ id: string }>;
        if (clash.length === 0) {
          newCode = candidate;
          break;
        }
      }
      if (!newCode) {
        return json({ error: 'Could not generate invite code' }, 500);
      }
      await sql`
        UPDATE public.units SET invite_code = ${newCode}, updated_at = now()
        WHERE id = ${member.unit_id}
      `;
      return json({ invite_code: newCode });
    }

    if (action === 'update-permissions') {
      const member = await requireSession(req);
      if (!member) return json({ error: 'Unauthorized' }, 401);
      if (member.role !== 'Owner') {
        return json({ error: 'Only the Owner can change permissions.' }, 403);
      }
      const canViewFinance = Boolean(body.helper_can_view_finance);
      const canDelete = Boolean(body.helper_can_delete);
      await sql`
        UPDATE public.units
        SET helper_can_view_finance = ${canViewFinance},
            helper_can_delete = ${canDelete},
            updated_at = now()
        WHERE id = ${member.unit_id}
      `;
      return json({
        helper_can_view_finance: canViewFinance,
        helper_can_delete: canDelete,
      });
    }

    if (action === 'remove-member') {
      const member = await requireSession(req);
      if (!member) return json({ error: 'Unauthorized' }, 401);
      if (member.role !== 'Owner') {
        return json({ error: 'Only the Owner can remove team members.' }, 403);
      }
      const memberId = String(body.memberId ?? '').trim();
      if (!memberId) {
        return json({ error: 'Missing memberId' }, 400);
      }
      const targetRows = (await sql`
        SELECT id, auth_user_id, role
        FROM public.unit_members
        WHERE id = ${memberId} AND unit_id = ${member.unit_id} AND deleted_at IS NULL
        LIMIT 1
      `) as Array<{ id: string; auth_user_id: string; role: string }>;
      const target = targetRows[0];
      if (!target) {
        return json({ error: 'Team member not found.' }, 404);
      }
      if (target.role === 'Owner' || target.auth_user_id === member.user_id) {
        return json({ error: 'Owner account cannot be removed.' }, 400);
      }
      await sql`
        UPDATE public.unit_members
        SET deleted_at = now(), updated_at = now()
        WHERE id = ${memberId} AND unit_id = ${member.unit_id}
      `;
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('auth route error:', action, err);
    return json({ error: 'Authentication service error' }, 500);
  }
}
