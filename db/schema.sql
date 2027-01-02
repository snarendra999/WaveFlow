-- Weave Neon Postgres schema (same-origin Vercel /api/* backend)
-- Strict application-level unit isolation: every query scopes by session member.unit_id.
-- Soft-delete enabled on all business tables; activity_log is append-only.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. app_users (salted scrypt passwords; no external auth domain dependency)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  password_hash text,
  is_migrated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_email
  ON public.app_users(lower(email))
  WHERE email IS NOT NULL AND email <> '';

-- ---------------------------------------------------------------------------
-- 2. units (organizations)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  name text NOT NULL,
  invite_code text NOT NULL,
  default_language text NOT NULL DEFAULT 'te' CHECK (default_language IN ('en', 'te')),
  helper_can_view_finance boolean NOT NULL DEFAULT false,
  helper_can_delete boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_units_invite_code
  ON public.units(upper(invite_code))
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 3. unit_members (per-org unique usernames)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.unit_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (username ~ '^[a-z0-9._-]{3,30}$'),
  email text,
  role text NOT NULL CHECK (role IN ('Owner', 'Helper')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_members_auth_user_id
  ON public.unit_members(auth_user_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_members_unit_username
  ON public.unit_members(unit_id, lower(username))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unit_members_unit_id ON public.unit_members(unit_id);

-- ---------------------------------------------------------------------------
-- 4. weavers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.weavers (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text,
  village text,
  joined_date date,
  left_date date,
  default_rate_per_saree numeric(12,2) NOT NULL DEFAULT 0 CHECK (default_rate_per_saree >= 0),
  advance_given numeric(12,2) NOT NULL DEFAULT 0 CHECK (advance_given >= 0),
  is_active boolean NOT NULL DEFAULT true,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_weavers_unit_id ON public.weavers(unit_id);

-- ---------------------------------------------------------------------------
-- 5. looms
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.looms (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  default_weaver_id text REFERENCES public.weavers(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 1,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_looms_unit_id ON public.looms(unit_id);
CREATE INDEX IF NOT EXISTS idx_looms_default_weaver_id ON public.looms(default_weaver_id);

-- ---------------------------------------------------------------------------
-- 6. daily_counts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_counts (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  loom_id text NOT NULL REFERENCES public.looms(id) ON DELETE CASCADE,
  weaver_id text REFERENCES public.weavers(id) ON DELETE SET NULL,
  count_date date NOT NULL,
  sarees_count integer NOT NULL DEFAULT 0 CHECK (sarees_count >= 0),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_daily_counts_unit_date ON public.daily_counts(unit_id, count_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_counts_unique_active
  ON public.daily_counts(unit_id, loom_id, count_date)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_daily_counts_loom_id ON public.daily_counts(loom_id);
CREATE INDEX IF NOT EXISTS idx_daily_counts_weaver_id ON public.daily_counts(weaver_id);

-- ---------------------------------------------------------------------------
-- 7. warps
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
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_warps_unit_loom ON public.warps(unit_id, loom_id);
CREATE INDEX IF NOT EXISTS idx_warps_loom_id ON public.warps(loom_id);

-- ---------------------------------------------------------------------------
-- 8. owed_entries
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
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_owed_entries_unit_date ON public.owed_entries(unit_id, entry_date);

-- ---------------------------------------------------------------------------
-- 9. wage_weeks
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
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_wage_weeks_unit_week_end ON public.wage_weeks(unit_id, week_end);
CREATE INDEX IF NOT EXISTS idx_wage_weeks_weaver_id ON public.wage_weeks(weaver_id);

-- ---------------------------------------------------------------------------
-- 10. expenses (includes 'wages' category)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  expense_date date NOT NULL,
  category text NOT NULL CHECK (category IN ('yarn', 'electricity', 'repairs', 'other', 'wages')),
  loom_id text REFERENCES public.looms(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  description text NOT NULL,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_expenses_unit_date ON public.expenses(unit_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_loom_id ON public.expenses(loom_id);

-- ---------------------------------------------------------------------------
-- 11. to_buy
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.to_buy (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  is_bought boolean NOT NULL DEFAULT false,
  expense_id text REFERENCES public.expenses(id) ON DELETE SET NULL,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_to_buy_unit_id ON public.to_buy(unit_id);
CREATE INDEX IF NOT EXISTS idx_to_buy_expense_id ON public.to_buy(expense_id);

-- ---------------------------------------------------------------------------
-- 12. loans (bank loans for power looms)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loans (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  lender_name text NOT NULL,
  loan_type text NOT NULL DEFAULT 'bank' CHECK (loan_type IN ('bank', 'mudra', 'cooperative', 'private')),
  loom_id text REFERENCES public.looms(id) ON DELETE SET NULL,
  principal_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (principal_amount >= 0),
  interest_rate_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (interest_rate_pct >= 0),
  monthly_emi numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_emi >= 0),
  emi_due_day integer NOT NULL DEFAULT 5 CHECK (emi_due_day BETWEEN 1 AND 31),
  start_date date NOT NULL,
  tenure_months integer NOT NULL DEFAULT 36 CHECK (tenure_months >= 1),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_loans_unit_id ON public.loans(unit_id);
CREATE INDEX IF NOT EXISTS idx_loans_loom_id ON public.loans(loom_id);

-- ---------------------------------------------------------------------------
-- 13. loan_payments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_payments (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  loan_id text NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  payment_date date NOT NULL,
  for_month text NOT NULL CHECK (for_month ~ '^\d{4}-\d{2}$'),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  principal_part numeric(12,2) NOT NULL DEFAULT 0 CHECK (principal_part >= 0),
  interest_part numeric(12,2) NOT NULL DEFAULT 0 CHECK (interest_part >= 0),
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_loan_payments_unit_date ON public.loan_payments(unit_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_loan_payments_loan_id ON public.loan_payments(loan_id);

-- ---------------------------------------------------------------------------
-- 14. activity_log (append-only audit trail per unit)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_log (
  id text PRIMARY KEY,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete', 'finish')),
  entity text NOT NULL CHECK (
    entity IN (
      'loom', 'weaver', 'daily_count', 'warp', 'owed_entry',
      'expense', 'wage_week', 'to_buy', 'loan', 'loan_payment'
    )
  ),
  entity_id text NOT NULL,
  summary text NOT NULL,
  old_value text,
  new_value text,
  entered_by text NOT NULL CHECK (entered_by IN ('Owner', 'Helper')),
  entered_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_log_unit_created ON public.activity_log(unit_id, created_at DESC);
