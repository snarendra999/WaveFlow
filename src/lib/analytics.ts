/**
 * Pure dashboard analytics & Bank Loan / EMI calculations (Mudireddypalli & unit-wide).
 * Keeps R-1..R-8 untouched in rules.ts; adds clean multi-period & loan reporting.
 */
import type { BankLoan, LoanPayment, WeaveDatabase } from '../types/domain';
import {
  calculateAmountOwed,
  calculateBuyerSareeSummary,
  calculateSareesWithYou,
  calculateWarpSareesCount,
  evaluateWarpStatus,
  getOwedEntryEffectiveAmount,
} from './rules';
import { addDaysToDateStr } from './rules';

export type DashboardPeriod = 'this_month' | 'last_month' | 'last_6_months' | 'all_time';

/** Returns YYYY-MM offset by deltaMonths from a YYYY-MM string */
export function shiftMonth(monthStr: string, deltaMonths: number): string {
  const [y, m] = monthStr.split('-').map((p) => Number.parseInt(p, 10));
  const total = y * 12 + (m - 1) + deltaMonths;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

/** Returns the last `count` months ending at `endMonth` in chronological order */
export function getRecentMonths(endMonth: string, count: number): string[] {
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    months.push(shiftMonth(endMonth, -i));
  }
  return months;
}

export function formatMonthShort(monthStr: string, locale: 'en' | 'te' = 'en'): string {
  const [y, m] = monthStr.split('-').map((p) => Number.parseInt(p, 10));
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function isDateInPeriod(
  dateOrMonth: string,
  period: DashboardPeriod,
  currentMonth: string
): boolean {
  const ym = dateOrMonth.slice(0, 7);
  if (period === 'all_time') return true;
  if (period === 'this_month') return ym === currentMonth;
  if (period === 'last_month') return ym === shiftMonth(currentMonth, -1);
  const startMonth = shiftMonth(currentMonth, -5);
  return ym >= startMonth && ym <= currentMonth;
}

export interface PeriodSummary {
  period: DashboardPeriod;
  sareesMade: number;
  sareesGiven: number;
  givenValue: number;
  receivedValue: number;
  deductionValue: number;
  wagesEarned: number;
  wagesPaid: number;
  wagesUnpaid: number;
  wagesExpense: number; // direct weaver wage payouts entered under Expenses
  yarn: number;
  electricity: number;
  repairs: number;
  other: number;
  operatingExpenses: number; // yarn + electricity + repairs + other
  totalOperatingCosts: number; // wagesEarned + operatingExpenses (R-7)
  operatingProfitGiven: number; // givenValue - totalOperatingCosts (R-8)
  operatingProfitReceived: number; // receivedValue - totalOperatingCosts (R-8)
  loanEmiPaid: number;
  loanPrincipalPaid: number;
  loanInterestPaid: number;
  totalCashOutflow: number; // operatingExpenses + wagesPaid + loanEmiPaid
  netAfterLoansGiven: number; // givenValue - totalOperatingCosts - loanEmiPaid
  netAfterLoansReceived: number; // receivedValue - totalOperatingCosts - loanEmiPaid
  costPerSaree: number;
  emiShareOfIncomePct: number;
}

export interface MonthlySeriesPoint {
  month: string;
  givenValue: number;
  receivedValue: number;
  deductionValue: number;
  wagesEarned: number;
  wagesPaid: number;
  wagesExpense: number;
  yarn: number;
  electricity: number;
  repairs: number;
  other: number;
  operatingExpenses: number;
  loanEmiPaid: number;
  loanPrincipalPaid: number;
  loanInterestPaid: number;
  totalOutflow: number; // totalOperatingCosts + loanEmiPaid
  netProfitGiven: number;
  sareesMade: number;
}

export function calculatePeriodSummary(
  db: WeaveDatabase,
  period: DashboardPeriod,
  currentMonth: string
): PeriodSummary {
  let sareesMade = 0;
  let sareesGiven = 0;
  let givenValue = 0;
  let receivedValue = 0;
  let deductionValue = 0;

  for (const dc of db.daily_counts) {
    if (!dc.deleted_at && isDateInPeriod(dc.count_date, period, currentMonth)) {
      sareesMade += dc.sarees_count;
    }
  }

  for (const oe of db.owed_entries) {
    if (oe.deleted_at || !isDateInPeriod(oe.entry_date, period, currentMonth)) continue;
    if (oe.type === 'given') {
      sareesGiven += oe.sarees_count ?? 0;
      givenValue += getOwedEntryEffectiveAmount(oe);
    } else if (oe.type === 'received') {
      receivedValue += oe.amount;
    } else if (oe.type === 'deduction') {
      deductionValue += oe.amount;
    }
  }

  let wagesEarned = 0;
  let wagesPaid = 0;
  let wagesUnpaid = 0;
  for (const ww of db.wage_weeks) {
    if (ww.deleted_at || !isDateInPeriod(ww.week_end, period, currentMonth)) continue;
    wagesEarned += ww.earned;
    if (ww.is_paid) wagesPaid += ww.to_pay;
    else wagesUnpaid += ww.to_pay;
  }

  let wagesExpense = 0;
  let yarn = 0;
  let electricity = 0;
  let repairs = 0;
  let other = 0;
  for (const ex of db.expenses) {
    if (ex.deleted_at || !isDateInPeriod(ex.expense_date, period, currentMonth)) continue;
    if (ex.category === 'wages') wagesExpense += ex.amount;
    else if (ex.category === 'yarn') yarn += ex.amount;
    else if (ex.category === 'electricity') electricity += ex.amount;
    else if (ex.category === 'repairs') repairs += ex.amount;
    else other += ex.amount;
  }
  wagesEarned += wagesExpense;
  wagesPaid += wagesExpense;

  // QA-004: ignore orphaned loan payments whose parent loan was soft-deleted.
  const activeLoanIds = new Set(
    (db.loans ?? []).filter((l) => !l.deleted_at).map((l) => l.id)
  );
  let loanEmiPaid = 0;
  let loanPrincipalPaid = 0;
  let loanInterestPaid = 0;
  for (const lp of db.loan_payments ?? []) {
    if (
      lp.deleted_at ||
      !activeLoanIds.has(lp.loan_id) ||
      !isDateInPeriod(lp.for_month || lp.payment_date, period, currentMonth)
    ) {
      continue;
    }
    loanEmiPaid += lp.amount;
    loanPrincipalPaid += lp.principal_part;
    loanInterestPaid += lp.interest_part;
  }

  const operatingExpenses = yarn + electricity + repairs + other;
  const totalOperatingCosts = wagesEarned + operatingExpenses;
  const operatingProfitGiven = givenValue - totalOperatingCosts;
  const operatingProfitReceived = receivedValue - totalOperatingCosts;
  const totalCashOutflow = operatingExpenses + wagesPaid + loanEmiPaid;
  const netAfterLoansGiven = operatingProfitGiven - loanEmiPaid;
  const netAfterLoansReceived = operatingProfitReceived - loanEmiPaid;
  const incomeBase = givenValue > 0 ? givenValue : receivedValue;

  return {
    period,
    sareesMade,
    sareesGiven,
    givenValue,
    receivedValue,
    deductionValue,
    wagesEarned,
    wagesPaid,
    wagesUnpaid,
    wagesExpense,
    yarn,
    electricity,
    repairs,
    other,
    operatingExpenses,
    totalOperatingCosts,
    operatingProfitGiven,
    operatingProfitReceived,
    loanEmiPaid,
    loanPrincipalPaid,
    loanInterestPaid,
    totalCashOutflow,
    netAfterLoansGiven,
    netAfterLoansReceived,
    costPerSaree: sareesMade > 0 ? Math.round(totalOperatingCosts / sareesMade) : 0,
    emiShareOfIncomePct:
      incomeBase > 0 ? Math.round((loanEmiPaid / incomeBase) * 1000) / 10 : 0,
  };
}

export function calculateMonthlySeries(
  db: WeaveDatabase,
  endMonth: string,
  monthCount = 6
): MonthlySeriesPoint[] {
  const months = getRecentMonths(endMonth, monthCount);
  const byMonth = new Map<string, MonthlySeriesPoint>();
  for (const month of months) {
    byMonth.set(month, {
      month,
      givenValue: 0,
      receivedValue: 0,
      deductionValue: 0,
      wagesEarned: 0,
      wagesPaid: 0,
      wagesExpense: 0,
      yarn: 0,
      electricity: 0,
      repairs: 0,
      other: 0,
      operatingExpenses: 0,
      loanEmiPaid: 0,
      loanPrincipalPaid: 0,
      loanInterestPaid: 0,
      totalOutflow: 0,
      netProfitGiven: 0,
      sareesMade: 0,
    });
  }

  for (const dc of db.daily_counts) {
    if (dc.deleted_at) continue;
    const pt = byMonth.get(dc.count_date.slice(0, 7));
    if (pt) pt.sareesMade += dc.sarees_count;
  }

  for (const oe of db.owed_entries) {
    if (oe.deleted_at) continue;
    const pt = byMonth.get(oe.entry_date.slice(0, 7));
    if (!pt) continue;
    if (oe.type === 'given') pt.givenValue += getOwedEntryEffectiveAmount(oe);
    else if (oe.type === 'received') pt.receivedValue += oe.amount;
    else if (oe.type === 'deduction') pt.deductionValue += oe.amount;
  }

  for (const ww of db.wage_weeks) {
    if (ww.deleted_at) continue;
    const pt = byMonth.get(ww.week_end.slice(0, 7));
    if (!pt) continue;
    pt.wagesEarned += ww.earned;
    if (ww.is_paid) pt.wagesPaid += ww.to_pay;
  }

  for (const ex of db.expenses) {
    if (ex.deleted_at) continue;
    const pt = byMonth.get(ex.expense_date.slice(0, 7));
    if (!pt) continue;
    if (ex.category === 'wages') {
      pt.wagesExpense += ex.amount;
      pt.wagesEarned += ex.amount;
      pt.wagesPaid += ex.amount;
    } else if (ex.category === 'yarn') pt.yarn += ex.amount;
    else if (ex.category === 'electricity') pt.electricity += ex.amount;
    else if (ex.category === 'repairs') pt.repairs += ex.amount;
    else pt.other += ex.amount;
  }

  const activeLoanIds = new Set(
    (db.loans ?? []).filter((l) => !l.deleted_at).map((l) => l.id)
  );
  for (const lp of db.loan_payments ?? []) {
    if (lp.deleted_at || !activeLoanIds.has(lp.loan_id)) continue;
    const pt = byMonth.get((lp.for_month || lp.payment_date).slice(0, 7));
    if (!pt) continue;
    pt.loanEmiPaid += lp.amount;
    pt.loanPrincipalPaid += lp.principal_part;
    pt.loanInterestPaid += lp.interest_part;
  }

  return months.map((m) => {
    const pt = byMonth.get(m)!;
    pt.operatingExpenses = pt.yarn + pt.electricity + pt.repairs + pt.other;
    pt.totalOutflow = pt.operatingExpenses + pt.wagesEarned + pt.loanEmiPaid;
    pt.netProfitGiven = pt.givenValue - pt.totalOutflow;
    return pt;
  });
}

export interface LoanCardStats {
  loan: BankLoan;
  totalPaid: number;
  principalRepaid: number;
  interestPaid: number;
  remainingBalance: number;
  progressPct: number;
  paymentsCount: number;
  paidThisMonth: boolean;
  isOverdueThisMonth: boolean;
  recentPayments: LoanPayment[];
}

export interface LoansPortfolioSummary {
  totalPrincipal: number;
  totalPrincipalRepaid: number;
  totalInterestPaid: number;
  totalAmountPaid: number;
  totalRemaining: number;
  monthlyEmiCommitment: number;
  activeLoansCount: number;
  overdueCount: number;
  dueThisMonthAmount: number;
  overallProgressPct: number;
  loanCards: LoanCardStats[];
}

/** Computes realistic remaining balance, repayment progress, and monthly due status for every power loom loan */
export function calculateLoansPortfolio(
  loans: BankLoan[],
  payments: LoanPayment[],
  currentDateIST: string
): LoansPortfolioSummary {
  const currentMonth = currentDateIST.slice(0, 7);
  const currentDay = Number.parseInt(currentDateIST.slice(8, 10), 10) || 1;
  const activeLoans = (loans ?? []).filter((l) => !l.deleted_at);
  const activePayments = (payments ?? []).filter((p) => !p.deleted_at);

  let totalPrincipal = 0;
  let totalPrincipalRepaid = 0;
  let totalInterestPaid = 0;
  let totalAmountPaid = 0;
  let monthlyEmiCommitment = 0;
  let activeLoansCount = 0;
  let overdueCount = 0;
  let dueThisMonthAmount = 0;

  const loanCards: LoanCardStats[] = activeLoans.map((loan) => {
    const lps = activePayments
      .filter((p) => p.loan_id === loan.id)
      .slice()
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));

    const totalPaid = lps.reduce((s, p) => s + p.amount, 0);
    const principalRepaid = lps.reduce((s, p) => s + p.principal_part, 0);
    const interestPaid = lps.reduce((s, p) => s + p.interest_part, 0);
    const remainingBalance = Math.max(0, loan.principal_amount - principalRepaid);
    const progressPct =
      loan.principal_amount > 0
        ? Math.min(100, Math.round((principalRepaid / loan.principal_amount) * 1000) / 10)
        : 0;
    const paidThisMonth = lps.some((p) => (p.for_month || p.payment_date.slice(0, 7)) === currentMonth);
    const isActive = loan.status === 'active' && remainingBalance > 0;
    const isOverdueThisMonth = isActive && !paidThisMonth && currentDay > loan.emi_due_day;

    totalPrincipal += loan.principal_amount;
    totalPrincipalRepaid += principalRepaid;
    totalInterestPaid += interestPaid;
    totalAmountPaid += totalPaid;
    if (isActive) {
      activeLoansCount += 1;
      monthlyEmiCommitment += loan.monthly_emi;
      if (!paidThisMonth) dueThisMonthAmount += loan.monthly_emi;
      if (isOverdueThisMonth) overdueCount += 1;
    }

    return {
      loan,
      totalPaid,
      principalRepaid,
      interestPaid,
      remainingBalance,
      progressPct,
      paymentsCount: lps.length,
      paidThisMonth,
      isOverdueThisMonth,
      recentPayments: lps.slice(0, 6),
    };
  });

  const totalRemaining = Math.max(0, totalPrincipal - totalPrincipalRepaid);
  const overallProgressPct =
    totalPrincipal > 0
      ? Math.min(100, Math.round((totalPrincipalRepaid / totalPrincipal) * 1000) / 10)
      : 0;

  return {
    totalPrincipal,
    totalPrincipalRepaid,
    totalInterestPaid,
    totalAmountPaid,
    totalRemaining,
    monthlyEmiCommitment,
    activeLoansCount,
    overdueCount,
    dueThisMonthAmount,
    overallProgressPct,
    loanCards,
  };
}

/** Suggests approximate monthly interest vs principal split for a loan payment */
export function suggestEmiSplit(
  loan: Pick<BankLoan, 'interest_rate_pct'>,
  remainingBalance: number,
  paymentAmount: number
): { principalPart: number; interestPart: number } {
  const safeAmount = Math.max(0, Math.round(paymentAmount));
  if (safeAmount === 0) return { principalPart: 0, interestPart: 0 };
  const monthlyRate = Math.max(0, loan.interest_rate_pct) / 12 / 100;
  const estInterest = Math.min(safeAmount, Math.round(Math.max(0, remainingBalance) * monthlyRate));
  return {
    principalPart: Math.max(0, safeAmount - estInterest),
    interestPart: estInterest,
  };
}

export interface LoomExpenseStat {
  loomId: string | null;
  label: string;
  total: number;
  repairs: number;
}

export function calculateExpensesByLoom(
  db: WeaveDatabase,
  period: DashboardPeriod,
  currentMonth: string,
  allLoomsLabel: string
): LoomExpenseStat[] {
  const map = new Map<string, LoomExpenseStat>();
  for (const ex of db.expenses) {
    if (ex.deleted_at || !isDateInPeriod(ex.expense_date, period, currentMonth)) continue;
    const key = ex.loom_id ?? '__all__';
    const label = ex.loom_id
      ? (db.looms.find((l) => l.id === ex.loom_id)?.name ?? ex.loom_id)
      : allLoomsLabel;
    const cur = map.get(key) ?? { loomId: ex.loom_id, label, total: 0, repairs: 0 };
    cur.total += ex.amount;
    if (ex.category === 'repairs') cur.repairs += ex.amount;
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export interface WeaverLeaderboardRow {
  weaverId: string;
  name: string;
  isActive: boolean;
  sarees: number;
  earned: number;
  paid: number;
  advanceGiven: number;
  pendingAdvance: number;
}

export function calculateWeaverLeaderboard(
  db: WeaveDatabase,
  period: DashboardPeriod,
  currentMonth: string
): WeaverLeaderboardRow[] {
  return db.weavers
    .filter((w) => !w.deleted_at)
    .map((w) => {
      const sarees = db.daily_counts
        .filter(
          (dc) =>
            !dc.deleted_at &&
            dc.weaver_id === w.id &&
            isDateInPeriod(dc.count_date, period, currentMonth)
        )
        .reduce((s, dc) => s + dc.sarees_count, 0);

      const weeksInPeriod = db.wage_weeks.filter(
        (ww) =>
          !ww.deleted_at &&
          ww.weaver_id === w.id &&
          isDateInPeriod(ww.week_end, period, currentMonth)
      );
      const earned = weeksInPeriod.reduce((s, ww) => s + ww.earned, 0);
      const paid = weeksInPeriod.filter((ww) => ww.is_paid).reduce((s, ww) => s + ww.to_pay, 0);

      const allCuts = db.wage_weeks
        .filter((ww) => !ww.deleted_at && ww.weaver_id === w.id)
        .reduce((s, ww) => s + ww.advance_cut, 0);

      return {
        weaverId: w.id,
        name: w.name,
        isActive: w.is_active,
        sarees,
        earned,
        paid,
        advanceGiven: w.advance_given,
        pendingAdvance: Math.max(0, w.advance_given - allCuts),
      };
    })
    .sort((a, b) => b.sarees - a.sarees || b.earned - a.earned);
}

export interface LoomProductionStat {
  loomId: string;
  name: string;
  sarees: number;
  warpN: number;
  warpPct: number;
  warpStage: 'none' | 'under_60' | 'nearing_finish' | 'finished';
  nextColourIn: number;
  activeColour: string;
}

export function calculateLoomProduction(
  db: WeaveDatabase,
  period: DashboardPeriod,
  currentMonth: string
): LoomProductionStat[] {
  const activeLooms = db.looms
    .filter((l) => !l.deleted_at && l.is_active)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order);

  return activeLooms.map((loom) => {
    const loomCounts = db.daily_counts.filter((d) => !d.deleted_at && d.loom_id === loom.id);
    const sarees = loomCounts
      .filter((d) => isDateInPeriod(d.count_date, period, currentMonth))
      .reduce((s, d) => s + d.sarees_count, 0);

    const activeWarp = db.warps.find(
      (w) => !w.deleted_at && w.loom_id === loom.id && w.status === 'active'
    );
    if (!activeWarp) {
      return {
        loomId: loom.id,
        name: loom.name,
        sarees,
        warpN: 0,
        warpPct: 0,
        warpStage: 'none' as const,
        nextColourIn: 0,
        activeColour: '',
      };
    }

    const warpN = calculateWarpSareesCount(activeWarp, loomCounts);
    const status = evaluateWarpStatus(warpN, activeWarp.body_colours);
    return {
      loomId: loom.id,
      name: loom.name,
      sarees,
      warpN,
      warpPct: Math.min(100, Math.round((warpN / 60) * 100)),
      warpStage: status.stage,
      nextColourIn: status.colour.nextChangeIn,
      activeColour: status.colour.currentColour,
    };
  });
}

export interface DailyHeatPoint {
  date: string;
  label: string;
  sarees: number;
}

export function calculateRecentDailyHeatmap(
  db: WeaveDatabase,
  todayIST: string,
  days = 14
): DailyHeatPoint[] {
  const totals = new Map<string, number>();
  for (const dc of db.daily_counts) {
    if (dc.deleted_at) continue;
    totals.set(dc.count_date, (totals.get(dc.count_date) ?? 0) + dc.sarees_count);
  }
  const result: DailyHeatPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = addDaysToDateStr(todayIST, -i);
    result.push({
      date: dt,
      label: dt.slice(8, 10),
      sarees: totals.get(dt) ?? 0,
    });
  }
  return result;
}

export function calculateFactoryOverviewSnapshot(db: WeaveDatabase, todayIST: string) {
  const buyerBalance = calculateAmountOwed(db.owed_entries);
  const buyerSummary = calculateBuyerSareeSummary(db.owed_entries);
  const sareesWithYou = calculateSareesWithYou(db.daily_counts, db.owed_entries);
  const loans = calculateLoansPortfolio(db.loans ?? [], db.loan_payments ?? [], todayIST);
  const activeLoomIds = new Set(
    db.looms.filter((l) => !l.deleted_at && l.is_active).map((l) => l.id)
  );
  const activeLoomsCount = activeLoomIds.size;
  const activeWarpsCount = db.warps.filter(
    (w) => !w.deleted_at && w.status === 'active' && activeLoomIds.has(w.loom_id)
  ).length;
  return {
    buyerBalance,
    buyerSummary,
    sareesWithYou,
    loans,
    activeLoomsCount,
    activeWarpsCount,
  };
}
