-- Weave v3 migration: Multi-company support — Org-scoped usernames & Org Code on Sign In
-- Allows Company A (SLV842) and Company B (ABC123) to both have usernames like 'raju' or 'helper1'.
-- resolve_login_email now requires (p_invite_code, p_username) for username login.

-- 1. Replace global unique username index with per-company unique index
DROP INDEX IF EXISTS public.idx_unit_members_username;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_members_unit_username
  ON public.unit_members(unit_id, lower(username))
  WHERE deleted_at IS NULL;

-- 2. Replace resolve_login_email to scope lookup by Organization Code + Username
DROP FUNCTION IF EXISTS public.resolve_login_email(text);

CREATE OR REPLACE FUNCTION public.resolve_login_email(
  p_invite_code text,
  p_username text
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.email
  FROM public.unit_members m
  JOIN public.units u ON u.id = m.unit_id
  WHERE upper(u.invite_code) = upper(trim(p_invite_code))
    AND u.deleted_at IS NULL
    AND lower(m.username) = lower(trim(p_username))
    AND m.deleted_at IS NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text, text) TO anon, authenticated;

-- 3. Update create_organization (fresh org has no existing username collisions)
CREATE OR REPLACE FUNCTION public.create_organization(
  p_org_name text,
  p_username text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_org_name text := trim(COALESCE(p_org_name, ''));
  v_username text := lower(trim(COALESCE(p_username, '')));
  v_unit_id uuid;
  v_invite_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF length(v_org_name) < 2 THEN
    RAISE EXCEPTION 'Organization name must be at least 2 characters';
  END IF;
  IF v_username !~ '^[a-z0-9._-]{3,30}$' THEN
    RAISE EXCEPTION 'Username must be 3-30 lowercase letters, numbers, dot, underscore, or hyphen';
  END IF;
  IF EXISTS (SELECT 1 FROM public.unit_members WHERE auth_user_id = v_uid AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'This account already belongs to an organization';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Verified email not found';
  END IF;

  v_invite_code := private.generate_invite_code();

  INSERT INTO public.units (auth_user_id, name, invite_code, default_language)
  VALUES (v_uid, v_org_name, v_invite_code, 'te')
  RETURNING id INTO v_unit_id;

  INSERT INTO public.unit_members (unit_id, auth_user_id, username, email, role)
  VALUES (v_unit_id, v_uid, v_username, v_email, 'Owner');

  RETURN jsonb_build_object(
    'unit_id', v_unit_id,
    'org_name', v_org_name,
    'invite_code', v_invite_code,
    'username', v_username,
    'role', 'Owner'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_organization(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_organization(text, text) TO authenticated;

-- 4. Update join_organization (username uniqueness checked ONLY within the target company)
CREATE OR REPLACE FUNCTION public.join_organization(
  p_invite_code text,
  p_username text,
  p_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_code text := upper(trim(COALESCE(p_invite_code, '')));
  v_username text := lower(trim(COALESCE(p_username, '')));
  v_unit record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_role NOT IN ('Owner', 'Helper') THEN
    RAISE EXCEPTION 'Role must be Owner or Helper';
  END IF;
  IF v_username !~ '^[a-z0-9._-]{3,30}$' THEN
    RAISE EXCEPTION 'Username must be 3-30 lowercase letters, numbers, dot, underscore, or hyphen';
  END IF;
  IF EXISTS (SELECT 1 FROM public.unit_members WHERE auth_user_id = v_uid AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'This account already belongs to an organization';
  END IF;

  SELECT id, name, invite_code INTO v_unit
  FROM public.units
  WHERE upper(invite_code) = v_code
    AND deleted_at IS NULL
  LIMIT 1;

  IF v_unit.id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.unit_members
    WHERE unit_id = v_unit.id
      AND lower(username) = v_username
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Username is already taken in this organization';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Verified email not found';
  END IF;

  INSERT INTO public.unit_members (unit_id, auth_user_id, username, email, role)
  VALUES (v_unit.id, v_uid, v_username, v_email, p_role);

  RETURN jsonb_build_object(
    'unit_id', v_unit.id,
    'org_name', v_unit.name,
    'invite_code', v_unit.invite_code,
    'username', v_username,
    'role', p_role
  );
END;
$$;

REVOKE ALL ON FUNCTION public.join_organization(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_organization(text, text, text) TO authenticated;
