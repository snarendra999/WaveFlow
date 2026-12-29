-- Weave v2 migration: Organization support + verified Gmail OTP + Username/Password + Invite Code
-- Renames existing unit to 'Sri Lakshmi Venkateswara Power Looms' and keeps all data intact.
-- Uses a private (non-exposed) schema for SECURITY DEFINER membership helpers to avoid RLS recursion.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ---------------------------------------------------------------------------
-- 1. Extend public.units with invite_code & allow multi-member organizations
-- ---------------------------------------------------------------------------
ALTER TABLE public.units
  ADD COLUMN IF NOT EXISTS invite_code text;

-- Generate deterministic readable invite code for existing seeded unit
UPDATE public.units
SET
  name = 'Sri Lakshmi Venkateswara Power Looms',
  invite_code = COALESCE(invite_code, 'SLV842')
WHERE id = '11111111-1111-1111-1111-111111111101';

-- Ensure any other existing unit has an invite code
UPDATE public.units
SET invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
WHERE invite_code IS NULL;

ALTER TABLE public.units
  ALTER COLUMN invite_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_units_invite_code
  ON public.units(upper(invite_code))
  WHERE deleted_at IS NULL;

-- Drop old 1-user-per-unit unique constraint (multiple members share an organization)
DROP INDEX IF EXISTS public.idx_units_auth_user_id;

-- ---------------------------------------------------------------------------
-- 2. Create public.unit_members table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.unit_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (username ~ '^[a-z0-9._-]{3,30}$'),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('Owner', 'Helper')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_members_auth_user_id
  ON public.unit_members(auth_user_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_members_username
  ON public.unit_members(lower(username))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unit_members_unit_id
  ON public.unit_members(unit_id);

-- Backfill existing Owner account cleanly (narendrasaka948@gmail.com)
INSERT INTO public.unit_members (unit_id, auth_user_id, username, email, role)
SELECT
  u.id,
  u.auth_user_id,
  'narendra',
  au.email,
  'Owner'
FROM public.units u
JOIN auth.users au ON au.id = u.auth_user_id
WHERE u.id = '11111111-1111-1111-1111-111111111101'
  AND u.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Add optional entered_by_name across all business tables & activity_log
-- ---------------------------------------------------------------------------
ALTER TABLE public.weavers       ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.looms         ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.daily_counts  ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.warps         ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.owed_entries  ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.wage_weeks    ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.expenses      ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.to_buy        ADD COLUMN IF NOT EXISTS entered_by_name text;
ALTER TABLE public.activity_log  ADD COLUMN IF NOT EXISTS entered_by_name text;

-- ---------------------------------------------------------------------------
-- 4. Private helper functions (NOT exposed in public API)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.current_user_unit_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.unit_id
  FROM public.unit_members m
  WHERE m.auth_user_id = (select auth.uid())
    AND m.deleted_at IS NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_current_user_owner(target_unit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.unit_members m
    WHERE m.unit_id = target_unit_id
      AND m.auth_user_id = (select auth.uid())
      AND m.role = 'Owner'
      AND m.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION private.generate_invite_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_code text;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
BEGIN
  LOOP
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.units WHERE upper(invite_code) = v_code AND deleted_at IS NULL
    );
  END LOOP;
  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION private.current_user_unit_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_current_user_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_unit_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_current_user_owner(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Safe RPCs for username login, Create Org, Join Org, Rotate Invite Code
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.email
  FROM public.unit_members m
  WHERE lower(m.username) = lower(trim(p_username))
    AND m.deleted_at IS NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;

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
  IF EXISTS (SELECT 1 FROM public.unit_members WHERE lower(username) = v_username AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Username is already taken';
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
  IF EXISTS (SELECT 1 FROM public.unit_members WHERE lower(username) = v_username AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Username is already taken';
  END IF;

  SELECT id, name, invite_code INTO v_unit
  FROM public.units
  WHERE upper(invite_code) = v_code
    AND deleted_at IS NULL
  LIMIT 1;

  IF v_unit.id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code';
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

CREATE OR REPLACE FUNCTION public.rotate_invite_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_unit_id uuid := private.current_user_unit_id();
  v_new_code text;
BEGIN
  IF v_unit_id IS NULL OR NOT private.is_current_user_owner(v_unit_id) THEN
    RAISE EXCEPTION 'Only an Owner can rotate the invite code';
  END IF;
  v_new_code := private.generate_invite_code();
  UPDATE public.units
  SET invite_code = v_new_code, updated_at = now()
  WHERE id = v_unit_id;
  RETURN v_new_code;
END;
$$;

REVOKE ALL ON FUNCTION public.rotate_invite_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rotate_invite_code() TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Grants & RLS on unit_members + updated member-based RLS on all tables
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.unit_members FROM anon;
GRANT SELECT ON TABLE public.unit_members TO authenticated;
ALTER TABLE public.unit_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS unit_members_select_same_org ON public.unit_members;
CREATE POLICY unit_members_select_same_org ON public.unit_members
  FOR SELECT TO authenticated
  USING (unit_id = private.current_user_unit_id());

-- Update units policies
DROP POLICY IF EXISTS units_select_own ON public.units;
DROP POLICY IF EXISTS units_insert_own ON public.units;
DROP POLICY IF EXISTS units_update_own ON public.units;

CREATE POLICY units_select_member ON public.units
  FOR SELECT TO authenticated
  USING (id = private.current_user_unit_id() OR auth_user_id = (select auth.uid()));
CREATE POLICY units_update_owner ON public.units
  FOR UPDATE TO authenticated
  USING (private.is_current_user_owner(id))
  WITH CHECK (private.is_current_user_owner(id));

-- Update all 9 org-scoped tables to check unit_id = private.current_user_unit_id()
DO $$
DECLARE
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'weavers','looms','daily_counts','warps','owed_entries','wage_weeks','expenses','to_buy'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_select_unit', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_insert_unit', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_update_unit', v_tbl);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (unit_id = private.current_user_unit_id())',
      v_tbl || '_select_unit', v_tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (unit_id = private.current_user_unit_id())',
      v_tbl || '_insert_unit', v_tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (unit_id = private.current_user_unit_id()) WITH CHECK (unit_id = private.current_user_unit_id())',
      v_tbl || '_update_unit', v_tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS activity_log_select_unit ON public.activity_log;
DROP POLICY IF EXISTS activity_log_insert_unit ON public.activity_log;
CREATE POLICY activity_log_select_unit ON public.activity_log
  FOR SELECT TO authenticated
  USING (unit_id = private.current_user_unit_id());
CREATE POLICY activity_log_insert_unit ON public.activity_log
  FOR INSERT TO authenticated
  WITH CHECK (unit_id = private.current_user_unit_id());
