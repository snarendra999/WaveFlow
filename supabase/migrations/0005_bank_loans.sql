-- Weave v5 migration: Power loom bank loans & EMI payments (Mudireddypalli & unit finance)
-- Follows strict organization isolation via private.current_user_unit_id() RLS policies.
-- Explicit FK indexes, grants to authenticated only, revoked from anon, soft-delete enabled.

-- ---------------------------------------------------------------------------
-- 1. public.loans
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
-- 2. public.loan_payments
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
-- 3. Extend activity_log entity check constraint for loan & loan_payment
-- ---------------------------------------------------------------------------
ALTER TABLE public.activity_log
  DROP CONSTRAINT IF EXISTS activity_log_entity_check;

ALTER TABLE public.activity_log
  ADD CONSTRAINT activity_log_entity_check CHECK (
    entity IN (
      'loom', 'weaver', 'daily_count', 'warp', 'owed_entry',
      'expense', 'wage_week', 'to_buy', 'loan', 'loan_payment'
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Grants & Row-Level Security (RLS)
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.loans, public.loan_payments FROM anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.loans, public.loan_payments TO authenticated;

ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS loans_select_unit ON public.loans;
DROP POLICY IF EXISTS loans_insert_unit ON public.loans;
DROP POLICY IF EXISTS loans_update_unit ON public.loans;
CREATE POLICY loans_select_unit ON public.loans
  FOR SELECT TO authenticated
  USING (unit_id = private.current_user_unit_id());
CREATE POLICY loans_insert_unit ON public.loans
  FOR INSERT TO authenticated
  WITH CHECK (unit_id = private.current_user_unit_id());
CREATE POLICY loans_update_unit ON public.loans
  FOR UPDATE TO authenticated
  USING (unit_id = private.current_user_unit_id())
  WITH CHECK (unit_id = private.current_user_unit_id());

DROP POLICY IF EXISTS loan_payments_select_unit ON public.loan_payments;
DROP POLICY IF EXISTS loan_payments_insert_unit ON public.loan_payments;
DROP POLICY IF EXISTS loan_payments_update_unit ON public.loan_payments;
CREATE POLICY loan_payments_select_unit ON public.loan_payments
  FOR SELECT TO authenticated
  USING (unit_id = private.current_user_unit_id());
CREATE POLICY loan_payments_insert_unit ON public.loan_payments
  FOR INSERT TO authenticated
  WITH CHECK (unit_id = private.current_user_unit_id());
CREATE POLICY loan_payments_update_unit ON public.loan_payments
  FOR UPDATE TO authenticated
  USING (unit_id = private.current_user_unit_id())
  WITH CHECK (unit_id = private.current_user_unit_id());
