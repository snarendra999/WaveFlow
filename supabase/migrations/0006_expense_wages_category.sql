-- Weave v6 migration: Add 'wages' category to public.expenses
-- Lets users enter weaver wage payouts directly under Expenses (e.g., Loom 1, Raju, 8 sarees @ ₹150 = ₹1,200).

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS expenses_category_check;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_category_check CHECK (
    category IN ('yarn', 'electricity', 'repairs', 'other', 'wages')
  );
