-- Weave v1 sample seed data (8 looms + sample weavers, warps, counts, owed, wages, expenses, to-buy, activity_log)
-- Usage:
--   1. Create your shared unit login user in Supabase Auth (email + password).
--   2. Replace the placeholder UUID below with that user's auth.users.id.
--   3. Run this script in the Supabase SQL Editor (or via supabase db reset).

DO $$
DECLARE
  v_auth_user_id uuid := '00000000-0000-0000-0000-000000000001';
  v_unit_id uuid := '11111111-1111-1111-1111-111111111101';
BEGIN
  -- Insert unit only if the referenced auth user exists
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_auth_user_id) THEN
    INSERT INTO public.units (id, auth_user_id, name, default_language)
    VALUES (v_unit_id, v_auth_user_id, 'Sri Lakshmi Power Loom Unit', 'te')
    ON CONFLICT (id) DO NOTHING;

    -- 4 sample weavers
    INSERT INTO public.weavers (id, unit_id, name, default_rate_per_saree, advance_given, entered_by)
    VALUES
      ('w-1', v_unit_id, 'Raju', 350, 1500, 'Owner'),
      ('w-2', v_unit_id, 'Lakshmi', 360, 1000, 'Owner'),
      ('w-3', v_unit_id, 'Srinivas', 350, 2000, 'Owner'),
      ('w-4', v_unit_id, 'Padma', 360, 500, 'Owner')
    ON CONFLICT (id) DO NOTHING;

    -- 8 seeded looms (never hard-coded in app logic)
    INSERT INTO public.looms (id, unit_id, name, default_weaver_id, sort_order, entered_by)
    VALUES
      ('loom-1', v_unit_id, 'Loom 1', 'w-1', 1, 'Owner'),
      ('loom-2', v_unit_id, 'Loom 2', 'w-2', 2, 'Owner'),
      ('loom-3', v_unit_id, 'Loom 3', 'w-3', 3, 'Owner'),
      ('loom-4', v_unit_id, 'Loom 4', 'w-4', 4, 'Owner'),
      ('loom-5', v_unit_id, 'Loom 5', 'w-1', 5, 'Owner'),
      ('loom-6', v_unit_id, 'Loom 6', 'w-2', 6, 'Owner'),
      ('loom-7', v_unit_id, 'Loom 7', 'w-3', 7, 'Owner'),
      ('loom-8', v_unit_id, 'Loom 8', 'w-4', 8, 'Owner')
    ON CONFLICT (id) DO NOTHING;

    -- Sample warps (including one at 12 and one nearing finish at 58)
    INSERT INTO public.warps (id, unit_id, loom_id, start_date, sarees_already_woven, blouse_pallu_colour, body_colours, status, entered_by, notes)
    VALUES
      ('warp-1', v_unit_id, 'loom-1', '2026-12-20', 12, 'Gold Zari', ARRAY['Red','Green','Blue','Yellow','Purple','Maroon'], 'active', 'Owner', '6-colour repeat warp'),
      ('warp-2', v_unit_id, 'loom-2', '2026-12-01', 58, 'Copper Border', ARRAY['Pink','Teal','Cream'], 'active', 'Owner', 'Nearing finish')
    ON CONFLICT (id) DO NOTHING;

    -- Sample daily counts (60 sarees total: 60 made - 50 given = 10 sarees with you)
    INSERT INTO public.daily_counts (id, unit_id, loom_id, weaver_id, count_date, sarees_count, entered_by, notes)
    VALUES
      ('dc-1', v_unit_id, 'loom-1', 'w-1', '2026-12-22', 3, 'Owner', NULL),
      ('dc-2', v_unit_id, 'loom-1', 'w-1', '2026-12-23', 4, 'Helper', 'Evening entry'),
      ('dc-3', v_unit_id, 'loom-2', 'w-2', '2026-12-23', 2, 'Owner', NULL),
      ('dc-4', v_unit_id, 'loom-3', 'w-4', '2026-12-23', 3, 'Owner', 'Padma covering for Srinivas'),
      ('dc-5', v_unit_id, 'loom-1', 'w-1', '2026-12-15', 4, 'Owner', 'Previous batch'),
      ('dc-6', v_unit_id, 'loom-3', 'w-3', '2026-12-15', 6, 'Owner', NULL),
      ('dc-7', v_unit_id, 'loom-4', 'w-4', '2026-12-16', 6, 'Helper', NULL),
      ('dc-8', v_unit_id, 'loom-5', 'w-1', '2026-12-16', 6, 'Owner', NULL),
      ('dc-9', v_unit_id, 'loom-6', 'w-2', '2026-12-17', 6, 'Helper', NULL),
      ('dc-10', v_unit_id, 'loom-7', 'w-3', '2026-12-17', 6, 'Owner', NULL),
      ('dc-11', v_unit_id, 'loom-8', 'w-4', '2026-12-18', 6, 'Helper', NULL),
      ('dc-12', v_unit_id, 'loom-5', 'w-1', '2026-12-18', 4, 'Owner', NULL),
      ('dc-13', v_unit_id, 'loom-6', 'w-2', '2026-12-19', 4, 'Helper', NULL)
    ON CONFLICT (id) DO NOTHING;

    -- Sample owed entries matching exact R-1 example (50@400=20,000; -5,000; -1,000 => ₹14,000)
    INSERT INTO public.owed_entries (id, unit_id, entry_date, type, sarees_count, rate_per_saree, amount, entered_by, notes)
    VALUES
      ('owed-1', v_unit_id, '2026-12-10', 'given', 50, 400, 20000, 'Owner', 'December batch 1'),
      ('owed-2', v_unit_id, '2026-12-14', 'received', NULL, NULL, 5000, 'Owner', 'Part payment'),
      ('owed-3', v_unit_id, '2026-12-18', 'deduction', NULL, NULL, 1000, 'Owner', 'Returned 2 sarees')
    ON CONFLICT (id) DO NOTHING;

    -- Sample wage week matching exact R-6 example (7@350 - 200 = ₹2,250)
    INSERT INTO public.wage_weeks (id, unit_id, weaver_id, week_start, week_end, sarees_count, rate_per_saree, earned, advance_cut, to_pay, is_paid, entered_by)
    VALUES
      ('wage-1', v_unit_id, 'w-1', '2026-12-14', '2026-12-20', 7, 350, 2450, 200, 2250, true, 'Owner')
    ON CONFLICT (id) DO NOTHING;

    -- Sample expenses across all 4 categories
    INSERT INTO public.expenses (id, unit_id, expense_date, category, loom_id, amount, description, entered_by)
    VALUES
      ('exp-1', v_unit_id, '2026-12-05', 'yarn', NULL, 4500, 'Silk yarn bundle', 'Owner'),
      ('exp-2', v_unit_id, '2026-12-08', 'electricity', NULL, 1800, 'Monthly power bill', 'Owner'),
      ('exp-3', v_unit_id, '2026-12-12', 'repairs', 'loom-3', 450, 'Shuttle spring fix', 'Helper'),
      ('exp-4', v_unit_id, '2026-12-15', 'other', NULL, 250, 'Oil and bobbins', 'Helper')
    ON CONFLICT (id) DO NOTHING;

    -- Sample to-buy items
    INSERT INTO public.to_buy (id, unit_id, item_name, is_bought, expense_id, entered_by, notes)
    VALUES
      ('buy-1', v_unit_id, 'Zari cone (gold)', false, NULL, 'Helper', 'Need 2 cones'),
      ('buy-2', v_unit_id, 'Loom machine oil', false, NULL, 'Owner', NULL)
    ON CONFLICT (id) DO NOTHING;

    -- Sample activity log
    INSERT INTO public.activity_log (id, unit_id, action, entity, entity_id, summary, old_value, new_value, entered_by)
    VALUES
      ('act-1', v_unit_id, 'create', 'owed_entry', 'owed-1', 'Given 50 @ ₹400', NULL, '₹20,000', 'Owner'),
      ('act-2', v_unit_id, 'create', 'owed_entry', 'owed-2', 'Received ₹5,000', NULL, '₹5,000', 'Owner'),
      ('act-3', v_unit_id, 'create', 'owed_entry', 'owed-3', 'Deduction ₹1,000', NULL, '₹1,000', 'Owner'),
      ('act-4', v_unit_id, 'create', 'expense', 'exp-3', 'Shuttle spring fix (Loom 3)', NULL, '₹450', 'Helper')
    ON CONFLICT (id) DO NOTHING;
  ELSE
    RAISE NOTICE 'Auth user % not found; create the Supabase Auth user and update v_auth_user_id before seeding.', v_auth_user_id;
  END IF;
END $$;
