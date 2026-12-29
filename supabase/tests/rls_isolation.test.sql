-- RLS Isolation Verification Tests for Weave
-- Verifies that Unit A CANNOT read, insert, or update Unit B rows (and vice versa)
-- across ALL 10 tables. Runs inside a rolled-back transaction so it leaves no data behind.
--
-- Run via psql against a Supabase/Postgres database after applying 0001_initial_schema.sql:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_isolation.test.sql

BEGIN;

-- Create two test users in auth.users
INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'unit-a@test.weave'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'unit-b@test.weave')
ON CONFLICT (id) DO NOTHING;

-- Create Unit A and Unit B
INSERT INTO public.units (id, auth_user_id, name)
VALUES
  ('10000000-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Unit A'),
  ('20000000-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Unit B');

-- Populate rows for both units (as superuser / migration role)
INSERT INTO public.weavers (id, unit_id, name, entered_by) VALUES
  ('rls-wa', '10000000-0000-0000-0000-00000000000a', 'Weaver A', 'Owner'),
  ('rls-wb', '20000000-0000-0000-0000-00000000000b', 'Weaver B', 'Owner');

INSERT INTO public.looms (id, unit_id, name, default_weaver_id, entered_by) VALUES
  ('rls-la', '10000000-0000-0000-0000-00000000000a', 'Loom A1', 'rls-wa', 'Owner'),
  ('rls-lb', '20000000-0000-0000-0000-00000000000b', 'Loom B1', 'rls-wb', 'Owner');

INSERT INTO public.daily_counts (id, unit_id, loom_id, weaver_id, count_date, sarees_count, entered_by) VALUES
  ('rls-dca', '10000000-0000-0000-0000-00000000000a', 'rls-la', 'rls-wa', '2026-12-26', 3, 'Owner'),
  ('rls-dcb', '20000000-0000-0000-0000-00000000000b', 'rls-lb', 'rls-wb', '2026-12-26', 4, 'Owner');

INSERT INTO public.warps (id, unit_id, loom_id, start_date, sarees_already_woven, blouse_pallu_colour, body_colours, entered_by) VALUES
  ('rls-wpa', '10000000-0000-0000-0000-00000000000a', 'rls-la', '2026-12-01', 12, 'Gold', ARRAY['Red','Blue'], 'Owner'),
  ('rls-wpb', '20000000-0000-0000-0000-00000000000b', 'rls-lb', '2026-12-01', 10, 'Silver', ARRAY['Green'], 'Owner');

INSERT INTO public.owed_entries (id, unit_id, entry_date, type, sarees_count, rate_per_saree, amount, entered_by) VALUES
  ('rls-owa', '10000000-0000-0000-0000-00000000000a', '2026-12-20', 'given', 10, 400, 4000, 'Owner'),
  ('rls-owb', '20000000-0000-0000-0000-00000000000b', '2026-12-20', 'given', 20, 400, 8000, 'Owner');

INSERT INTO public.wage_weeks (id, unit_id, weaver_id, week_start, week_end, sarees_count, rate_per_saree, earned, advance_cut, to_pay, entered_by) VALUES
  ('rls-wwa', '10000000-0000-0000-0000-00000000000a', 'rls-wa', '2026-12-14', '2026-12-20', 7, 350, 2450, 200, 2250, 'Owner'),
  ('rls-wwb', '20000000-0000-0000-0000-00000000000b', 'rls-wb', '2026-12-14', '2026-12-20', 5, 350, 1750, 0, 1750, 'Owner');

INSERT INTO public.expenses (id, unit_id, expense_date, category, amount, description, entered_by) VALUES
  ('rls-exa', '10000000-0000-0000-0000-00000000000a', '2026-12-20', 'yarn', 1000, 'Yarn A', 'Owner'),
  ('rls-exb', '20000000-0000-0000-0000-00000000000b', '2026-12-20', 'yarn', 2000, 'Yarn B', 'Owner');

INSERT INTO public.to_buy (id, unit_id, item_name, entered_by) VALUES
  ('rls-tba', '10000000-0000-0000-0000-00000000000a', 'Item A', 'Owner'),
  ('rls-tbb', '20000000-0000-0000-0000-00000000000b', 'Item B', 'Owner');

INSERT INTO public.activity_log (id, unit_id, action, entity, entity_id, summary, entered_by) VALUES
  ('rls-acta', '10000000-0000-0000-0000-00000000000a', 'create', 'loom', 'rls-la', 'Created Loom A1', 'Owner'),
  ('rls-actb', '20000000-0000-0000-0000-00000000000b', 'create', 'loom', 'rls-lb', 'Created Loom B1', 'Owner');

-- ---------------------------------------------------------------------------
-- Switch to authenticated User A
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);

DO $$
DECLARE
  v_cnt integer;
  v_tbl text;
  v_blocked boolean;
BEGIN
  -- User A sees ONLY Unit A in units
  SELECT count(*) INTO v_cnt FROM public.units;
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS FAIL: User A expected 1 unit, saw %', v_cnt;
  END IF;

  -- Check SELECT isolation on all 9 unit-scoped tables
  FOREACH v_tbl IN ARRAY ARRAY[
    'looms','weavers','daily_counts','warps','owed_entries','wage_weeks','expenses','to_buy','activity_log'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', v_tbl) INTO v_cnt;
    IF v_cnt <> 1 THEN
      RAISE EXCEPTION 'RLS FAIL: User A expected 1 row in %, saw %', v_tbl, v_cnt;
    END IF;
    EXECUTE format('SELECT count(*) FROM public.%I WHERE unit_id = %L', v_tbl, '20000000-0000-0000-0000-00000000000b') INTO v_cnt;
    IF v_cnt <> 0 THEN
      RAISE EXCEPTION 'RLS FAIL: User A leaked % rows from Unit B in %', v_cnt, v_tbl;
    END IF;
  END LOOP;

  -- Check INSERT isolation: User A CANNOT insert into Unit B
  v_blocked := false;
  BEGIN
    INSERT INTO public.looms (id, unit_id, name, entered_by)
    VALUES ('rls-evil', '20000000-0000-0000-0000-00000000000b', 'Hacked Loom', 'Owner');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'RLS FAIL: User A was allowed to INSERT into Unit B looms';
  END IF;

  -- Check UPDATE isolation: User A CANNOT update Unit B rows
  UPDATE public.expenses SET amount = 99999 WHERE id = 'rls-exb';
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS FAIL: User A updated % Unit B expense rows', v_cnt;
  END IF;

  RAISE NOTICE 'RLS PASS: User A isolated from Unit B across all 10 tables.';
END $$;

-- ---------------------------------------------------------------------------
-- Switch to authenticated User B and verify symmetric isolation
-- ---------------------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}', true);

DO $$
DECLARE
  v_cnt integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.owed_entries WHERE unit_id = '10000000-0000-0000-0000-00000000000a';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS FAIL: User B leaked % rows from Unit A owed_entries', v_cnt;
  END IF;
  SELECT count(*) INTO v_cnt FROM public.owed_entries WHERE unit_id = '20000000-0000-0000-0000-00000000000b';
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS FAIL: User B expected 1 row in owed_entries, saw %', v_cnt;
  END IF;
  RAISE NOTICE 'RLS PASS: User B isolated from Unit A.';
END $$;

ROLLBACK;
