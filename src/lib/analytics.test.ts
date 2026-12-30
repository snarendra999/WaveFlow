import { describe, it, expect } from 'vitest';
import {
  calculateExpensesByLoom,
  calculateFactoryOverviewSnapshot,
  calculateLoansPortfolio,
  calculateLoomProduction,
  calculateMonthlySeries,
  calculatePeriodSummary,
  calculateRecentDailyHeatmap,
  calculateWeaverLeaderboard,
  getRecentMonths,
  shiftMonth,
  suggestEmiSplit,
} from './analytics';
import { buildGrandSamplePreview } from './samplePreview';
import { createEmptyDatabase } from '../store/WeaveStore';

describe('Dashboard Analytics & Bank Loans', () => {
  it('shifts months across year boundaries accurately', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(getRecentMonths('2026-02', 4)).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('computes principal/interest split accurately for EMI payments', () => {
    const split = suggestEmiSplit({ interest_rate_pct: 12 }, 200000, 10000);
    // 1% monthly interest on 2,00,000 = 2,000 interest, 8,000 principal
    expect(split).toEqual({ principalPart: 8000, interestPart: 2000 });

    const capped = suggestEmiSplit({ interest_rate_pct: 24 }, 200000, 3000);
    expect(capped).toEqual({ principalPart: 0, interestPart: 3000 });
  });

  it('tracks loans portfolio, remaining balance, repayment %, and overdue status', () => {
    const db = createEmptyDatabase();
    db.loans = [
      {
        id: 'ln-1',
        unit_id: 'u-1',
        lender_name: 'SBI Mudireddypalli',
        loan_type: 'mudra',
        loom_id: null,
        principal_amount: 500000,
        interest_rate_pct: 9.5,
        monthly_emi: 16000,
        emi_due_day: 5,
        start_date: '2026-01-05',
        tenure_months: 36,
        status: 'active',
        entered_by: 'Owner',
        created_at: '2026-01-05T10:00:00+05:30',
        updated_at: '2026-01-05T10:00:00+05:30',
        deleted_at: null,
      },
      {
        id: 'ln-2',
        unit_id: 'u-1',
        lender_name: 'Co-op Loan',
        loan_type: 'cooperative',
        loom_id: null,
        principal_amount: 100000,
        interest_rate_pct: 8,
        monthly_emi: 5000,
        emi_due_day: 25,
        start_date: '2026-01-25',
        tenure_months: 24,
        status: 'active',
        entered_by: 'Owner',
        created_at: '2026-01-25T10:00:00+05:30',
        updated_at: '2026-01-25T10:00:00+05:30',
        deleted_at: null,
      },
    ];
    db.loan_payments = [
      {
        id: 'lp-1',
        unit_id: 'u-1',
        loan_id: 'ln-1',
        payment_date: '2026-12-05',
        for_month: '2026-12',
        amount: 16000,
        principal_part: 12000,
        interest_part: 4000,
        entered_by: 'Owner',
        created_at: '2026-12-05T10:00:00+05:30',
        updated_at: '2026-12-05T10:00:00+05:30',
        deleted_at: null,
      },
      {
        id: 'lp-deleted',
        unit_id: 'u-1',
        loan_id: 'ln-2',
        payment_date: '2026-12-20',
        for_month: '2026-12',
        amount: 5000,
        principal_part: 4000,
        interest_part: 1000,
        entered_by: 'Owner',
        created_at: '2026-12-20T10:00:00+05:30',
        updated_at: '2026-12-20T10:00:00+05:30',
        deleted_at: '2026-12-21T10:00:00+05:30',
      },
    ];

    const portfolio = calculateLoansPortfolio(db.loans, db.loan_payments, '2026-12-26');
    expect(portfolio.totalPrincipal).toBe(600000);
    expect(portfolio.totalPrincipalRepaid).toBe(12000);
    expect(portfolio.totalInterestPaid).toBe(4000);
    expect(portfolio.totalRemaining).toBe(588000);
    expect(portfolio.monthlyEmiCommitment).toBe(21000);
    // ln-1 paid; ln-2 due 25th, deleted payment ignored -> overdue on 26th
    expect(portfolio.overdueCount).toBe(1);
    expect(portfolio.dueThisMonthAmount).toBe(5000);
    expect(portfolio.overallProgressPct).toBe(2);
  });

  it('computes net after EMIs separately from operating profit (R-7 / R-8 preserved)', () => {
    const sample = buildGrandSamplePreview('unit-test');
    const summary = calculatePeriodSummary(sample, 'last_6_months', '2026-12');
    const expectedNet =
      summary.givenValue - summary.totalOperatingCosts - summary.loanEmiPaid;
    expect(summary.netAfterLoansGiven).toBe(expectedNet);
    expect(summary.loanEmiPaid).toBeGreaterThan(0);

    const series = calculateMonthlySeries(sample, '2026-12', 6);
    expect(series).toHaveLength(6);

    const loomEx = calculateExpensesByLoom(sample, 'all_time', '2026-12', 'All looms');
    expect(loomEx.length).toBeGreaterThan(0);

    const leaders = calculateWeaverLeaderboard(sample, 'all_time', '2026-12');
    expect(leaders).toHaveLength(4);
    expect(leaders[0].earned).toBeGreaterThan(0);

    const prod = calculateLoomProduction(sample, 'all_time', '2026-12');
    expect(prod).toHaveLength(8);

    const heat = calculateRecentDailyHeatmap(sample, '2026-12-26', 14);
    expect(heat).toHaveLength(14);
  });

  it('counts wages expenses under weaver wages without double-counting in profit or other', () => {
    const db = createEmptyDatabase();
    db.expenses = [
      {
        id: 'exp-wage-1',
        unit_id: 'u-1',
        expense_date: '2026-12-15',
        category: 'wages',
        loom_id: 'loom-1',
        amount: 1200, // 8 sarees x ₹150
        description: 'Wages — Raju (8 × ₹150)',
        entered_by: 'Owner',
        created_at: '2026-12-15T10:00:00+05:30',
        updated_at: '2026-12-15T10:00:00+05:30',
        deleted_at: null,
      },
    ];

    const summary = calculatePeriodSummary(db, 'this_month', '2026-12');
    expect(summary.wagesExpense).toBe(1200);
    expect(summary.wagesEarned).toBe(1200);
    expect(summary.other).toBe(0);
    expect(summary.totalOperatingCosts).toBe(1200);
  });

  it('ignores orphaned loan payments and warps on deleted looms (QA-004, QA-013)', () => {
    const db = createEmptyDatabase();
    db.looms = [
      {
        id: 'loom-del',
        unit_id: 'u-1',
        name: 'Old Loom',
        default_weaver_id: null,
        is_active: false,
        sort_order: 1,
        entered_by: 'Owner',
        created_at: '2026-12-01T10:00:00+05:30',
        updated_at: '2026-12-02T10:00:00+05:30',
        deleted_at: '2026-12-02T10:00:00+05:30',
      },
    ];
    db.warps = [
      {
        id: 'warp-orphan',
        unit_id: 'u-1',
        loom_id: 'loom-del',
        start_date: '2026-12-01',
        end_date: null,
        sarees_already_woven: 5,
        blouse_pallu_colour: 'Gold',
        body_colours: ['Red'],
        status: 'active',
        entered_by: 'Owner',
        created_at: '2026-12-01T10:00:00+05:30',
        updated_at: '2026-12-01T10:00:00+05:30',
        deleted_at: null,
      },
    ];
    db.loans = [
      {
        id: 'ln-del',
        unit_id: 'u-1',
        lender_name: 'Deleted Bank',
        loan_type: 'bank',
        loom_id: null,
        principal_amount: 100000,
        interest_rate_pct: 10,
        monthly_emi: 5000,
        emi_due_day: 5,
        start_date: '2026-12-01',
        tenure_months: 24,
        status: 'active',
        entered_by: 'Owner',
        created_at: '2026-12-01T10:00:00+05:30',
        updated_at: '2026-12-10T10:00:00+05:30',
        deleted_at: '2026-12-10T10:00:00+05:30',
      },
    ];
    db.loan_payments = [
      {
        id: 'lp-orphan',
        unit_id: 'u-1',
        loan_id: 'ln-del',
        payment_date: '2026-12-05',
        for_month: '2026-12',
        amount: 5000,
        principal_part: 4200,
        interest_part: 800,
        entered_by: 'Owner',
        created_at: '2026-12-05T10:00:00+05:30',
        updated_at: '2026-12-05T10:00:00+05:30',
        deleted_at: null,
      },
    ];

    const summary = calculatePeriodSummary(db, 'this_month', '2026-12');
    expect(summary.loanEmiPaid).toBe(0);
    const series = calculateMonthlySeries(db, '2026-12', 1);
    expect(series[0].loanEmiPaid).toBe(0);
    const snap = calculateFactoryOverviewSnapshot(db, '2026-12-30');
    expect(snap.activeWarpsCount).toBe(0);
  });
});
