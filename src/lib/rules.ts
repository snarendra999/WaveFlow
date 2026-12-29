/**
 * Pure business rule functions for Weave (R-1 through R-8).
 * Milestone 2 implements R-1 through R-5 (plus types/stubs ready for R-6..R-8).
 */

export interface OwedEntryInput {
  type: 'given' | 'received' | 'deduction';
  sarees_count?: number | null;
  rate_per_saree?: number | null;
  amount: number;
  deleted_at?: string | null;
}

/**
 * R-1: Amount owed = sum(sarees_given * rate) - sum(received) - sum(deductions).
 * Ignores soft-deleted entries.
 */
export function calculateAmountOwed(entries: OwedEntryInput[]): number {
  let givenTotal = 0;
  let receivedTotal = 0;
  let deductionTotal = 0;

  for (const entry of entries) {
    if (entry.deleted_at) continue;
    if (entry.type === 'given') {
      const value =
        entry.sarees_count != null && entry.rate_per_saree != null
          ? entry.sarees_count * entry.rate_per_saree
          : entry.amount;
      givenTotal += value;
    } else if (entry.type === 'received') {
      receivedTotal += entry.amount;
    } else if (entry.type === 'deduction') {
      deductionTotal += entry.amount;
    }
  }

  return givenTotal - receivedTotal - deductionTotal;
}

export interface DailyCountInput {
  loom_id: string;
  count_date: string; // YYYY-MM-DD
  sarees_count: number;
  deleted_at?: string | null;
}

/**
 * R-2: Sarees with you = total_sarees_made - total_sarees_given.
 * Ignores soft-deleted records.
 */
export function calculateSareesWithYou(
  dailyCounts: Pick<DailyCountInput, 'sarees_count' | 'deleted_at'>[],
  owedEntries: Pick<OwedEntryInput, 'type' | 'sarees_count' | 'deleted_at'>[]
): number {
  const totalMade = dailyCounts
    .filter((d) => !d.deleted_at)
    .reduce((sum, d) => sum + d.sarees_count, 0);

  const totalGiven = owedEntries
    .filter((e) => !e.deleted_at && e.type === 'given')
    .reduce((sum, e) => sum + (e.sarees_count ?? 0), 0);

  return totalMade - totalGiven;
}

export interface WarpProgressInput {
  sarees_already_woven: number;
  start_date: string; // YYYY-MM-DD
  end_date?: string | null; // YYYY-MM-DD if finished
  body_colours: string[]; // 1..6 free-text colours
}

export interface WarpColourState {
  /** 0-based index into body_colours */
  colourIndex: number;
  /** 1-based position (1..k) */
  position: number;
  /** Total colours configured (k, 1..6) */
  totalColours: number;
  /** Active body colour label (or empty string if none) */
  currentColour: string;
  /** Sarees remaining before next body colour change (1..5) */
  nextChangeIn: number;
}

/**
 * R-3 & R-4:
 * index = floor(n / 5) mod k (k = body colours count, 1..6).
 * Display 1-based position (index + 1 of k).
 * Next colour change is in (5 - (n mod 5)) sarees (for the next saree to weave).
 */
export function getWarpBodyColourState(n: number, bodyColours: string[]): WarpColourState {
  const cleanColours = bodyColours.map((c) => c.trim()).filter(Boolean);
  const k = Math.min(Math.max(cleanColours.length, 1), 6);
  const safeN = Math.max(0, Math.floor(n));
  const colourIndex = Math.floor(safeN / 5) % k;
  const nextChangeIn = 5 - (safeN % 5);

  return {
    colourIndex,
    position: colourIndex + 1,
    totalColours: cleanColours.length > 0 ? k : 0,
    currentColour: cleanColours[colourIndex] ?? '',
    nextChangeIn,
  };
}

export type WarpStage = 'under_60' | 'nearing_finish' | 'finished';

export interface WarpStatus {
  n: number;
  stage: WarpStage;
  /** e.g. "Warp 12/60" when n < 60, or "Warp 60" / "Warp finished" */
  minLeft: number;
  maxLeft: number;
  showFinishButton: boolean;
  showStartNewButton: boolean;
  colour: WarpColourState;
}

/**
 * R-4 & R-5: Computes total sarees woven on a warp and its R-5 progress state.
 * Counts daily_counts for the loom where count_date >= warp.start_date
 * (and <= warp.end_date if finished) and not soft-deleted.
 */
export function calculateWarpSareesCount(
  warp: Pick<WarpProgressInput, 'sarees_already_woven' | 'start_date' | 'end_date'>,
  loomDailyCounts: DailyCountInput[]
): number {
  const added = loomDailyCounts
    .filter((d) => {
      if (d.deleted_at) return false;
      if (d.count_date < warp.start_date) return false;
      if (warp.end_date && d.count_date > warp.end_date) return false;
      return true;
    })
    .reduce((sum, d) => sum + d.sarees_count, 0);

  return Math.max(0, warp.sarees_already_woven + added);
}

export interface PassbookEntryInput extends OwedEntryInput {
  id: string;
  entry_date: string; // YYYY-MM-DD
  created_at: string; // ISO
}

export interface PassbookRow<T extends PassbookEntryInput> {
  entry: T;
  /** Signed impact on balance (+ for given, - for received/deduction) */
  signedAmount: number;
  /** Effective gross value (sarees_count * rate_per_saree for given) */
  effectiveAmount: number;
  /** Running balance after this entry */
  runningBalance: number;
}

/**
 * Computes effective amount of an owed entry.
 */
export function getOwedEntryEffectiveAmount(entry: OwedEntryInput): number {
  if (entry.type === 'given' && entry.sarees_count != null && entry.rate_per_saree != null) {
    return entry.sarees_count * entry.rate_per_saree;
  }
  return entry.amount;
}

export interface BuyerSareeSummary {
  totalGivenSarees: number;
  totalGivenValue: number;
  totalReceivedValue: number;
  totalDeductionValue: number;
  balanceAmount: number;
  averageRate: number;
  hasMixedRates: boolean;
  receivedSareesEquiv: number;
  deductionSareesEquiv: number;
  pendingSareesEquiv: number;
}

/**
 * Formats a saree count equivalent nicely (e.g., 35 -> "35", 12.5 -> "12.5").
 */
export function formatSareeEquiv(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Computes saree-count equivalents for buyer balance, payments received, and deductions
 * using the weighted average rate of given batches (ignores soft-deleted entries).
 */
export function calculateBuyerSareeSummary(entries: OwedEntryInput[]): BuyerSareeSummary {
  let totalGivenSarees = 0;
  let totalGivenValue = 0;
  let totalReceivedValue = 0;
  let explicitReceivedSarees = 0;
  let uncountedReceivedValue = 0;
  let totalDeductionValue = 0;
  const distinctRates = new Set<number>();

  for (const entry of entries) {
    if (entry.deleted_at) continue;
    if (entry.type === 'given') {
      const count = entry.sarees_count ?? 0;
      const value = getOwedEntryEffectiveAmount(entry);
      totalGivenSarees += count;
      totalGivenValue += value;
      if (entry.rate_per_saree != null && entry.rate_per_saree > 0) {
        distinctRates.add(entry.rate_per_saree);
      }
    } else if (entry.type === 'received') {
      totalReceivedValue += entry.amount;
      if (entry.sarees_count != null && entry.sarees_count > 0) {
        explicitReceivedSarees += entry.sarees_count;
      } else {
        uncountedReceivedValue += entry.amount;
      }
    } else if (entry.type === 'deduction') {
      totalDeductionValue += entry.amount;
    }
  }

  const balanceAmount = totalGivenValue - totalReceivedValue - totalDeductionValue;
  const averageRate = totalGivenSarees > 0 ? totalGivenValue / totalGivenSarees : 0;
  const receivedSareesEquiv =
    explicitReceivedSarees + (averageRate > 0 ? uncountedReceivedValue / averageRate : 0);

  return {
    totalGivenSarees,
    totalGivenValue,
    totalReceivedValue,
    totalDeductionValue,
    balanceAmount,
    averageRate,
    hasMixedRates: distinctRates.size > 1,
    receivedSareesEquiv,
    deductionSareesEquiv: averageRate > 0 ? totalDeductionValue / averageRate : 0,
    pendingSareesEquiv: averageRate > 0 ? balanceAmount / averageRate : 0,
  };
}

/**
 * Builds newest-first passbook with chronological running balance (ignoring soft-deleted).
 */
export function buildPassbookRows<T extends PassbookEntryInput>(entries: T[]): PassbookRow<T>[] {
  const active = entries
    .filter((e) => !e.deleted_at)
    .slice()
    .sort((a, b) => {
      if (a.entry_date !== b.entry_date) {
        return a.entry_date.localeCompare(b.entry_date);
      }
      return a.created_at.localeCompare(b.created_at);
    });

  let running = 0;
  const rows: PassbookRow<T>[] = active.map((entry) => {
    const effectiveAmount = getOwedEntryEffectiveAmount(entry);
    const signedAmount = entry.type === 'given' ? effectiveAmount : -effectiveAmount;
    running += signedAmount;
    return {
      entry,
      signedAmount,
      effectiveAmount,
      runningBalance: running,
    };
  });

  return rows.reverse();
}

export interface WageWeekCostInput {
  week_end: string; // YYYY-MM-DD (Sunday)
  earned: number;
  deleted_at?: string | null;
}

export interface ExpenseCostInput {
  expense_date: string; // YYYY-MM-DD
  category: 'yarn' | 'electricity' | 'repairs' | 'other' | 'wages';
  amount: number;
  deleted_at?: string | null;
}

export interface OwedMonthInput extends OwedEntryInput {
  entry_date: string; // YYYY-MM-DD
}

export interface MonthlyProfitBreakdown {
  month: string; // YYYY-MM
  givenValue: number;
  receivedValue: number;
  wagesEarned: number;
  yarn: number;
  electricity: number;
  repairs: number;
  other: number;
  totalCosts: number;
  profitGivenView: number;
  profitReceivedView: number;
}

/**
 * R-7 & R-8:
 * - Costs = weaver_wages_earned + yarn + electricity + repairs + other
 * - Wage week belongs to the month in which week_end falls
 * - Given view = value of sarees given in month - costs
 * - Received view = money received in month - costs
 */
export function calculateMonthlyProfit(
  month: string, // YYYY-MM
  owedEntries: OwedMonthInput[],
  wageWeeks: WageWeekCostInput[],
  expenses: ExpenseCostInput[]
): MonthlyProfitBreakdown {
  let givenValue = 0;
  let receivedValue = 0;

  for (const e of owedEntries) {
    if (e.deleted_at || !e.entry_date.startsWith(month)) continue;
    if (e.type === 'given') {
      givenValue += getOwedEntryEffectiveAmount(e);
    } else if (e.type === 'received') {
      receivedValue += e.amount;
    }
  }

  let wagesEarned = 0;
  for (const w of wageWeeks) {
    if (w.deleted_at || !w.week_end.startsWith(month)) continue;
    wagesEarned += w.earned;
  }

  let yarn = 0;
  let electricity = 0;
  let repairs = 0;
  let other = 0;

  for (const ex of expenses) {
    if (ex.deleted_at || !ex.expense_date.startsWith(month)) continue;
    if (ex.category === 'wages') wagesEarned += ex.amount;
    else if (ex.category === 'yarn') yarn += ex.amount;
    else if (ex.category === 'electricity') electricity += ex.amount;
    else if (ex.category === 'repairs') repairs += ex.amount;
    else other += ex.amount;
  }

  const totalCosts = wagesEarned + yarn + electricity + repairs + other;

  return {
    month,
    givenValue,
    receivedValue,
    wagesEarned,
    yarn,
    electricity,
    repairs,
    other,
    totalCosts,
    profitGivenView: givenValue - totalCosts,
    profitReceivedView: receivedValue - totalCosts,
  };
}

/**
 * Returns Monday..Sunday week bounds (YYYY-MM-DD) containing the given YYYY-MM-DD date.
 * Uses pure UTC calendar arithmetic to avoid timezone shifts.
 */
export function getWeekBoundsMonSun(dateStr: string): { weekStart: string; weekEnd: string } {
  const [y, m, d] = dateStr.split('-').map((part) => Number.parseInt(part, 10));
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = date.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;

  return {
    weekStart: fmt(monday),
    weekEnd: fmt(sunday),
  };
}

/**
 * Shifts a YYYY-MM-DD date by deltaDays using pure UTC calendar math.
 */
export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map((part) => Number.parseInt(part, 10));
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate()
  ).padStart(2, '0')}`;
}

export interface WeaverDailyCountInput extends DailyCountInput {
  weaver_id: string | null;
}

/**
 * R-6 helper: Sums sarees made by a specific weaver in [weekStart, weekEnd].
 * Covering weavers are credited on the days they worked via daily_counts.weaver_id.
 */
export function getWeaverSareesForWeek(
  weaverId: string,
  weekStart: string,
  weekEnd: string,
  dailyCounts: WeaverDailyCountInput[]
): number {
  return dailyCounts
    .filter(
      (d) =>
        !d.deleted_at &&
        d.weaver_id === weaverId &&
        d.count_date >= weekStart &&
        d.count_date <= weekEnd
    )
    .reduce((sum, d) => sum + d.sarees_count, 0);
}

export interface WeeklyWageInput {
  sarees: number;
  rate: number;
  advanceCut: number;
  advanceGiven: number;
  /** Cumulative advance_cut across ALL OTHER non-deleted wage weeks for this weaver */
  otherWeeksAdvanceCut: number;
}

export interface WeeklyWageResult {
  earned: number;
  toPay: number;
  pendingAdvanceBeforeCut: number;
  pendingAdvanceAfterCut: number;
  /** True when advanceCut > pendingAdvanceBeforeCut (R-6 warning) */
  exceedsPendingAdvance: boolean;
}

/**
 * R-6:
 * - earned = sarees * rate
 * - to_pay = earned - advance_cut
 * - pending_advance = advance_given - cumulative_advance_cut
 * - Warn if advance_cut > pending_advance (available before this week's cut)
 */
export function calculateWeeklyWage(input: WeeklyWageInput): WeeklyWageResult {
  const safeSarees = Math.max(0, input.sarees);
  const safeRate = Math.max(0, input.rate);
  const safeCut = Math.max(0, input.advanceCut);
  const safeAdvanceGiven = Math.max(0, input.advanceGiven);
  const safeOtherCuts = Math.max(0, input.otherWeeksAdvanceCut);

  const earned = safeSarees * safeRate;
  const toPay = earned - safeCut;
  const pendingAdvanceBeforeCut = safeAdvanceGiven - safeOtherCuts;
  const pendingAdvanceAfterCut = pendingAdvanceBeforeCut - safeCut;
  const exceedsPendingAdvance = safeCut > Math.max(0, pendingAdvanceBeforeCut);

  return {
    earned,
    toPay,
    pendingAdvanceBeforeCut,
    pendingAdvanceAfterCut,
    exceedsPendingAdvance,
  };
}

export interface WeaverHistoryInput {
  id: string;
  advance_given: number;
}

export interface WeaverHistoryWageInput {
  id: string;
  weaver_id: string;
  week_start: string;
  week_end: string;
  sarees_count: number;
  earned: number;
  advance_cut: number;
  to_pay: number;
  is_paid: boolean;
  deleted_at?: string | null;
}

export interface WeaverHistoryCountInput extends WeaverDailyCountInput {
  id: string;
}

export interface WeaverHistorySummary {
  totalSarees: number;
  daysWorked: number;
  avgSareesPerDay: number;
  totalEarned: number;
  totalPaid: number;
  totalAdvanceCut: number;
  pendingAdvance: number;
  lastWorkedDate: string | null;
  recentCounts: WeaverHistoryCountInput[];
  wageHistory: WeaverHistoryWageInput[];
}

/**
 * Computes a weaver's work, wage, and advance history from unit records (ignoring soft-deleted).
 */
export function calculateWeaverHistory(
  weaver: WeaverHistoryInput,
  dailyCounts: WeaverHistoryCountInput[],
  wageWeeks: WeaverHistoryWageInput[]
): WeaverHistorySummary {
  const counts = dailyCounts
    .filter((d) => !d.deleted_at && d.weaver_id === weaver.id)
    .slice()
    .sort((a, b) => b.count_date.localeCompare(a.count_date));

  const weeks = wageWeeks
    .filter((w) => !w.deleted_at && w.weaver_id === weaver.id)
    .slice()
    .sort((a, b) => b.week_end.localeCompare(a.week_end));

  const totalSarees = counts.reduce((sum, c) => sum + c.sarees_count, 0);
  const uniqueDates = new Set(counts.filter((c) => c.sarees_count > 0).map((c) => c.count_date));
  const daysWorked = uniqueDates.size;
  const avgSareesPerDay = daysWorked > 0 ? Math.round((totalSarees / daysWorked) * 10) / 10 : 0;

  const totalEarned = weeks.reduce((sum, w) => sum + w.earned, 0);
  const totalPaid = weeks.filter((w) => w.is_paid).reduce((sum, w) => sum + w.to_pay, 0);
  const totalAdvanceCut = weeks.reduce((sum, w) => sum + w.advance_cut, 0);
  const pendingAdvance = weaver.advance_given - totalAdvanceCut;
  const lastWorkedDate = counts.length > 0 ? counts[0].count_date : null;

  return {
    totalSarees,
    daysWorked,
    avgSareesPerDay,
    totalEarned,
    totalPaid,
    totalAdvanceCut,
    pendingAdvance,
    lastWorkedDate,
    recentCounts: counts.slice(0, 15),
    wageHistory: weeks,
  };
}

/**
 * R-5:
 * - n < 60: show "Warp n/60" and "Sarees left: (60-n) to (62-n)"
 * - 60 <= n < 62: drop "/60", show "left: 0 to (62-n)", show Finish warp button
 * - n >= 62: show "Warp finished" + Start new warp
 */
export function evaluateWarpStatus(
  n: number,
  bodyColours: string[]
): WarpStatus {
  const safeN = Math.max(0, Math.floor(n));
  const colour = getWarpBodyColourState(safeN, bodyColours);

  if (safeN < 60) {
    return {
      n: safeN,
      stage: 'under_60',
      minLeft: 60 - safeN,
      maxLeft: 62 - safeN,
      showFinishButton: false,
      showStartNewButton: false,
      colour,
    };
  }

  if (safeN < 62) {
    return {
      n: safeN,
      stage: 'nearing_finish',
      minLeft: 0,
      maxLeft: 62 - safeN,
      showFinishButton: true,
      showStartNewButton: false,
      colour,
    };
  }

  return {
    n: safeN,
    stage: 'finished',
    minLeft: 0,
    maxLeft: 0,
    showFinishButton: false,
    showStartNewButton: true,
    colour,
  };
}
