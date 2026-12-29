-- Weave v4 migration: Optional weaver profile fields for Weaver History & Recruitment
-- Keeps strict organization isolation via existing unit_members RLS policies.

ALTER TABLE public.weavers
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS village text,
  ADD COLUMN IF NOT EXISTS joined_date date,
  ADD COLUMN IF NOT EXISTS left_date date;
