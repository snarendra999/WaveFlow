import { describe, it, expect } from 'vitest';
import migrationSql from '../../supabase/migrations/0001_initial_schema.sql?raw';
import loansMigrationSql from '../../supabase/migrations/0005_bank_loans.sql?raw';
import neonSchemaSql from '../../db/schema.sql?raw';
import apiAuthSource from '../../api/auth.ts?raw';
import apiSyncSource from '../../api/sync.ts?raw';
import seedSql from '../../supabase/seed.sql?raw';
import rlsSql from '../../supabase/tests/rls_isolation.test.sql?raw';
import supabaseClientSource from './supabase.ts?raw';

const REQUIRED_TABLES = [
  'units',
  'looms',
  'weavers',
  'daily_counts',
  'warps',
  'owed_entries',
  'wage_weeks',
  'expenses',
  'to_buy',
  'activity_log',
];

describe('Supabase Schema & RLS Verification', () => {
  it('creates all 10 required tables and enables RLS on each one', () => {
    for (const table of REQUIRED_TABLES) {
      expect(migrationSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(migrationSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it('defines unit-isolating SELECT and INSERT policies for every table', () => {
    for (const table of REQUIRED_TABLES) {
      expect(migrationSql).toMatch(new RegExp(`ON public\\.${table}[\\s\\S]{0,120}FOR SELECT`));
      expect(migrationSql).toMatch(new RegExp(`ON public\\.${table}[\\s\\S]{0,120}FOR INSERT`));
    }
  });

  it('seeds 8 looms and sample entries matching R-1 and R-6 examples', () => {
    for (let i = 1; i <= 8; i++) {
      expect(seedSql).toContain(`'loom-${i}'`);
    }
    expect(seedSql).toContain('20000');
    expect(seedSql).toContain('2250');
  });

  it('includes a rolled-back SQL RLS isolation test covering Unit A vs Unit B', () => {
    expect(rlsSql).toContain('BEGIN;');
    expect(rlsSql).toContain('SET LOCAL ROLE authenticated;');
    expect(rlsSql).toContain('ROLLBACK;');
    expect(rlsSql).toContain('User A leaked');
    expect(rlsSql).toContain('User B leaked');
  });

  it('uses only VITE_ env vars and never embeds service_role keys', () => {
    expect(migrationSql).not.toMatch(/service_role/i);
    expect(supabaseClientSource).not.toMatch(/service_role/i);
    expect(supabaseClientSource).toContain('import.meta.env.VITE_SUPABASE_URL');
    expect(supabaseClientSource).toContain('import.meta.env.VITE_SUPABASE_ANON_KEY');
  });

  it('adds unit-isolated loans and loan_payments tables with RLS in 0005 migration', () => {
    for (const table of ['loans', 'loan_payments']) {
      expect(loansMigrationSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(loansMigrationSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(loansMigrationSql).toContain(`private.current_user_unit_id()`);
    }
    expect(loansMigrationSql).toContain('REVOKE ALL ON TABLE public.loans, public.loan_payments FROM anon;');
    expect(loansMigrationSql).toContain("'loan_payment'");
  });

  it('defines all Neon Postgres tables and enforces unit isolation & FK checks in api/sync', () => {
    for (const table of [...REQUIRED_TABLES, 'app_users', 'unit_members', 'loans', 'loan_payments']) {
      expect(neonSchemaSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
    }
    expect(neonSchemaSql).toContain("'wages'");
    expect(apiSyncSource).toContain('unit_id: member.unit_id');
    expect(apiSyncSource).toContain('WHERE public.${table}.unit_id = EXCLUDED.unit_id');
    expect(apiSyncSource).toContain('Invalid reference for');
    // QA-006: server always enforces authenticated role & username
    expect(apiSyncSource).toContain('entered_by: member.role');
    expect(apiSyncSource).toContain('entered_by_name: member.username');
    expect(apiSyncSource).not.toContain('raw.entered_by ===');
    // QA-001: invite-code join-org cannot self-elevate to Owner
    expect(apiAuthSource).toContain("const role = 'Helper' as const;");
    expect(apiAuthSource).not.toContain("body.role === 'Owner'");
  });
});
