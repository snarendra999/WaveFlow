-- Weave v1 initial schema (Supabase / Postgres)
-- Single shared unit login per unit; strict Row-Level Security (RLS) isolates units.
-- Follows Supabase best practices:
--   - TO authenticated on every policy (no deprecated auth.role())
--   - (select auth.uid()) subquery for query plan caching
--   - Inline EXISTS check (no SECURITY DEFINER function exposed in public)
--   - Both USING and WITH CHECK on all UPDATE policies
--   - Explicit grants to authenticated; revoked from anon
--   - Soft-delete via deleted_at; append-only activity_log

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. units
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  default_language text NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'te')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_units_auth_user_id
  ON public.units(auth_user_id)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2. weavers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.weavers (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  default_rate_per_saree numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_rate_per_saree >= 0),
  advance_given numeric(12,2) NOT NULL DEFAULT 0 CHECK (advance_given >= 0),
  is_active boolean NOT NULL DEFAULT true,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_weavers_unit_id ON public.weavers(unit_id);

-- ---------------------------------------------------------------------------
-- 3. looms
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.looms (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  default_weaver_id text REFERENCES public.weavers(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 1,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_looms_unit_id ON public.looms(unit_id);
CREATE INDEX IF NOT EXISTS idx_looms_default_weaver_id ON public.looms(default_weaver_id);

-- ---------------------------------------------------------------------------
-- 4. daily_counts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_counts (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  loom_id text NOT NULL REFERENCES public.looms(id) ON DELETE CASCADE,
  weaver_id text REFERENCES public.weavers(id) ON DELETE SET NULL,
  count_date date NOT NULL,
  sarees_count integer NOT NULL DEFAULT 0 CHECK (sarees_count >= 0),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_daily_counts_unit_date
  ON public.daily_counts(unit_id, count_date);
CREATE INDEX IF NOT EXISTS idx_daily_counts_loom_id ON public.daily_counts(loom_id);
CREATE INDEX IF NOT EXISTS idx_daily_counts_weaver_id ON public.daily_counts(weaver_id);

-- ---------------------------------------------------------------------------
-- 5. warps
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.warps (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  loom_id text NOT NULL REFERENCES public.looms(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date,
  sarees_already_woven integer NOT NULL DEFAULT 0 CHECK (sarees_already_woven >= 0),
  blouse_pallu_colour text NOT NULL,
  body_colours text[] NOT NULL CHECK (cardinality(body_colours) BETWEEN 1 AND 6),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished')),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_warps_unit_loom ON public.warps(unit_id, loom_id);
CREATE INDEX IF NOT EXISTS idx_warps_loom_id ON public.warps(loom_id);

-- ---------------------------------------------------------------------------
-- 6. owed_entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owed_entries (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  type text NOT NULL CHECK (type IN ('given', 'received', 'deduction')),
  sarees_count integer CHECK (sarees_count IS NULL OR sarees_count >= 0),
  rate_per_saree numeric(12,2) CHECK (rate_per_saree IS NULL OR rate_per_saree >= 0),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_owed_entries_unit_date
  ON public.owed_entries(unit_id, entry_date);

-- ---------------------------------------------------------------------------
-- 7. wage_weeks (Mon-Sun; belongs to month in which week_end falls)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wage_weeks (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  weaver_id text NOT NULL REFERENCES public.weavers(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  week_end date NOT NULL,
  sarees_count integer NOT NULL DEFAULT 0 CHECK (sarees_count >= 0),
  rate_per_saree numeric(12,2) NOT NULL DEFAULT 0 CHECK (rate_per_saree >= 0),
  earned numeric(12,2) NOT NULL DEFAULT 0 CHECK (earned >= 0),
  advance_cut numeric(12,2) NOT NULL DEFAULT 0 CHECK (advance_cut >= 0),
  to_pay numeric(12,2) NOT NULL DEFAULT 0,
  is_paid boolean NOT NULL DEFAULT false,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_wage_weeks_unit_week_end
  ON public.wage_weeks(unit_id, week_end);
CREATE INDEX IF NOT EXISTS idx_wage_weeks_weaver_id ON public.wage_weeks(weaver_id);

-- ---------------------------------------------------------------------------
-- 8. expenses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  expense_date date NOT NULL,
  category text NOT NULL CHECK (category IN ('yarn', 'electricity', 'repairs', 'other')),
  loom_id text REFERENCES public.looms(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  description text NOT NULL,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_expenses_unit_date
  ON public.expenses(unit_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_loom_id ON public.expenses(loom_id);

-- ---------------------------------------------------------------------------
-- 9. to_buy
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.to_buy (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  is_bought boolean NOT NULL DEFAULT false,
  expense_id text REFERENCES public.expenses(id) ON DELETE SET NULL,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_to_buy_unit_id ON public.to_buy(unit_id);
CREATE INDEX IF NOT EXISTS idx_to_buy_expense_id ON public.to_buy(expense_id);

-- ---------------------------------------------------------------------------
-- 10. activity_log (append-only audit trail per unit)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_log (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete', 'finish')),
  entity text NOT NULL CHECK (
    entity IN ('loom', 'weaver', 'daily_count', 'warp', 'owed_entry', 'expense', 'wage_week', 'to_buy')
  ),
  entity_id text NOT NULL,
  summary text NOT NULL,
  old_value text,
  new_value text,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_log_unit_created
  ON public.activity_log(unit_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Explicit Data API privileges (revoked from anon, scoped to authenticated)
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE
  public.units,
  public.weavers,
  public.looms,
  public.daily_counts,
  public.warps,
  public.owed_entries,
  public.wage_weeks,
  public.expenses,
  public.to_buy,
  public.activity_log
FROM anon;

GRANT SELECT, INSERT, UPDATE ON TABLE
  public.units,
  public.weavers,
  public.looms,
  public.daily_counts,
  public.warps,
  public.owed_entries,
  public.wage_weeks,
  public.expenses,
  public.to_buy
TO authenticated;

GRANT SELECT, INSERT ON TABLE public.activity_log TO authenticated;

-- ---------------------------------------------------------------------------
-- Row-Level Security (RLS) on ALL 10 tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weavers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.looms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owed_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wage_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.to_buy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- units policies
CREATE POLICY units_select_own ON public.units
  FOR SELECT TO authenticated
  USING (auth_user_id = (select auth.uid()));
CREATE POLICY units_insert_own ON public.units
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = (select auth.uid()));
CREATE POLICY units_update_own ON public.units
  FOR UPDATE TO authenticated
  USING (auth_user_id = (select auth.uid()))
  WITH CHECK (auth_user_id = (select auth.uid()));

-- weavers policies
CREATE POLICY weavers_select_unit ON public.weavers
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY weavers_insert_unit ON public.weavers
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY weavers_update_unit ON public.weavers
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- looms policies
CREATE POLICY looms_select_unit ON public.looms
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY looms_insert_unit ON public.looms
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY looms_update_unit ON public.looms
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- daily_counts policies
CREATE POLICY daily_counts_select_unit ON public.daily_counts
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY daily_counts_insert_unit ON public.daily_counts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY daily_counts_update_unit ON public.daily_counts
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- warps policies
CREATE POLICY warps_select_unit ON public.warps
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY warps_insert_unit ON public.warps
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY warps_update_unit ON public.warps
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- owed_entries policies
CREATE POLICY owed_entries_select_unit ON public.owed_entries
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY owed_entries_insert_unit ON public.owed_entries
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY owed_entries_update_unit ON public.owed_entries
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- wage_weeks policies
CREATE POLICY wage_weeks_select_unit ON public.wage_weeks
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY wage_weeks_insert_unit ON public.wage_weeks
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY wage_weeks_update_unit ON public.wage_weeks
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- expenses policies
CREATE POLICY expenses_select_unit ON public.expenses
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY expenses_insert_unit ON public.expenses
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY expenses_update_unit ON public.expenses
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- to_buy policies
CREATE POLICY to_buy_select_unit ON public.to_buy
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY to_buy_insert_unit ON public.to_buy
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY to_buy_update_unit ON public.to_buy
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));

-- activity_log policies (append-only: SELECT and INSERT only)
CREATE POLICY activity_log_select_unit ON public.activity_log
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
CREATE POLICY activity_log_insert_unit ON public.activity_log
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.units u WHERE u.id = unit_id AND u.auth_user_id = (select auth.uid()) AND u.deleted_at IS NULL));
