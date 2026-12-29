import { describe, it, expect } from 'vitest';
import {
  addDaysToDateStr,
  buildPassbookRows,
  calculateAmountOwed,
  calculateBuyerSareeSummary,
  calculateMonthlyProfit,
  calculateSareesWithYou,
  calculateWarpSareesCount,
  calculateWeeklyWage,
  calculateWeaverHistory,
  evaluateWarpStatus,
  formatSareeEquiv,
  getWarpBodyColourState,
  getWeaverSareesForWeek,
  getWeekBoundsMonSun,
} from './rules';
import { formatActor, formatINR } from './format';

describe('Business Rules R-1 to R-5', () => {
  describe('R-1: Amount owed', () => {
    it('matches exact example: 50@400 -> 20,000; -5,000 -> 15,000; -1,000 -> 14,000', () => {
      const given = [
        { type: 'given' as const, sarees_count: 50, rate_per_saree: 400, amount: 20000 },
      ];
      expect(calculateAmountOwed(given)).toBe(20000);

      const withReceived = [
        ...given,
        { type: 'received' as const, amount: 5000 },
      ];
      expect(calculateAmountOwed(withReceived)).toBe(15000);

      const withDeduction = [
        ...withReceived,
        { type: 'deduction' as const, amount: 1000 },
      ];
      expect(calculateAmountOwed(withDeduction)).toBe(14000);
    });

    it('ignores soft-deleted entries', () => {
      const entries = [
        { type: 'given' as const, sarees_count: 10, rate_per_saree: 500, amount: 5000 },
        {
          type: 'received' as const,
          amount: 2000,
          deleted_at: '2026-12-25T10:00:00+05:30',
        },
      ];
      expect(calculateAmountOwed(entries)).toBe(5000);
    });

    it('calculates buyer saree-count equivalents for paid, deducted, and pending', () => {
      const summary = calculateBuyerSareeSummary([
        { type: 'given', sarees_count: 50, rate_per_saree: 400, amount: 20000 },
        { type: 'received', amount: 5000 },
        { type: 'deduction', amount: 1000 },
      ]);
      expect(summary.totalGivenSarees).toBe(50);
      expect(summary.averageRate).toBe(400);
      expect(summary.hasMixedRates).toBe(false);
      expect(formatSareeEquiv(summary.receivedSareesEquiv)).toBe('12.5');
      expect(formatSareeEquiv(summary.deductionSareesEquiv)).toBe('2.5');
      expect(formatSareeEquiv(summary.pendingSareesEquiv)).toBe('35');
    });

    it('uses explicit sarees_count on received entries when provided', () => {
      const summary = calculateBuyerSareeSummary([
        { type: 'given', sarees_count: 20, rate_per_saree: 400, amount: 8000 },
        { type: 'received', sarees_count: 10, amount: 4000 },
        { type: 'received', amount: 1000 },
      ]);
      expect(formatSareeEquiv(summary.receivedSareesEquiv)).toBe('12.5');
      expect(formatSareeEquiv(summary.pendingSareesEquiv)).toBe('7.5');
    });
  });

  describe('R-2: Sarees with you', () => {
    it('calculates total_sarees_made - total_sarees_given and ignores soft-deleted', () => {
      const counts = [
        { sarees_count: 30 },
        { sarees_count: 25 },
        { sarees_count: 10, deleted_at: '2026-12-25T10:00:00+05:30' },
      ];
      const owed = [
        { type: 'given' as const, sarees_count: 40 },
        { type: 'received' as const, sarees_count: null },
        { type: 'given' as const, sarees_count: 5, deleted_at: '2026-12-25T11:00:00+05:30' },
      ];
      expect(calculateSareesWithYou(counts, owed)).toBe(15);
    });
  });

  describe('R-3 & R-4: Body colour rotation & next change', () => {
    const sixColours = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Maroon'];

    it('matches exact example: warp 12 -> body colour 3 of 6, next in 3', () => {
      const state = getWarpBodyColourState(12, sixColours);
      expect(state.position).toBe(3);
      expect(state.totalColours).toBe(6);
      expect(state.currentColour).toBe('Blue');
      expect(state.nextChangeIn).toBe(3);
    });

    it.each([
      { n: 0, expectedPos: 1, expectedNext: 5, expectedColour: 'Red' },
      { n: 4, expectedPos: 1, expectedNext: 1, expectedColour: 'Red' },
      { n: 5, expectedPos: 2, expectedNext: 5, expectedColour: 'Green' },
      { n: 12, expectedPos: 3, expectedNext: 3, expectedColour: 'Blue' },
      { n: 29, expectedPos: 6, expectedNext: 1, expectedColour: 'Maroon' },
      { n: 30, expectedPos: 1, expectedNext: 5, expectedColour: 'Red' },
      { n: 59, expectedPos: 6, expectedNext: 1, expectedColour: 'Maroon' },
      { n: 60, expectedPos: 1, expectedNext: 5, expectedColour: 'Red' },
      { n: 61, expectedPos: 1, expectedNext: 4, expectedColour: 'Red' },
      { n: 62, expectedPos: 1, expectedNext: 3, expectedColour: 'Red' },
    ])('handles n=$n with 6 colours', ({ n, expectedPos, expectedNext, expectedColour }) => {
      const state = getWarpBodyColourState(n, sixColours);
      expect(state.position).toBe(expectedPos);
      expect(state.totalColours).toBe(6);
      expect(state.nextChangeIn).toBe(expectedNext);
      expect(state.currentColour).toBe(expectedColour);
    });

    it('rotates properly with < 6 body colours (e.g., 3 colours)', () => {
      const threeColours = ['Pink', 'Gold', 'Teal'];
      expect(getWarpBodyColourState(0, threeColours)).toMatchObject({
        position: 1,
        totalColours: 3,
        currentColour: 'Pink',
        nextChangeIn: 5,
      });
      expect(getWarpBodyColourState(12, threeColours)).toMatchObject({
        position: 3,
        totalColours: 3,
        currentColour: 'Teal',
        nextChangeIn: 3,
      });
      expect(getWarpBodyColourState(15, threeColours)).toMatchObject({
        position: 1,
        totalColours: 3,
        currentColour: 'Pink',
        nextChangeIn: 5,
      });
    });
  });

  describe('R-5: Warp progress (60-62) and past-day count edits', () => {
    const colours = ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Maroon'];

    it('shows Warp n/60 and Sarees left (60-n) to (62-n) when n < 60', () => {
      const s12 = evaluateWarpStatus(12, colours);
      expect(s12.stage).toBe('under_60');
      expect(s12.minLeft).toBe(48);
      expect(s12.maxLeft).toBe(50);
      expect(s12.showFinishButton).toBe(false);
      expect(s12.showStartNewButton).toBe(false);

      const s59 = evaluateWarpStatus(59, colours);
      expect(s59.stage).toBe('under_60');
      expect(s59.minLeft).toBe(1);
      expect(s59.maxLeft).toBe(3);
    });

    it('drops /60, shows left 0 to (62-n) and Finish warp button for 60 <= n < 62', () => {
      const s60 = evaluateWarpStatus(60, colours);
      expect(s60.stage).toBe('nearing_finish');
      expect(s60.minLeft).toBe(0);
      expect(s60.maxLeft).toBe(2);
      expect(s60.showFinishButton).toBe(true);
      expect(s60.showStartNewButton).toBe(false);

      const s61 = evaluateWarpStatus(61, colours);
      expect(s61.stage).toBe('nearing_finish');
      expect(s61.minLeft).toBe(0);
      expect(s61.maxLeft).toBe(1);
      expect(s61.showFinishButton).toBe(true);
    });

    it('shows Warp finished and Start new warp when n >= 62', () => {
      const s62 = evaluateWarpStatus(62, colours);
      expect(s62.stage).toBe('finished');
      expect(s62.showFinishButton).toBe(false);
      expect(s62.showStartNewButton).toBe(true);
    });

    it('recalculates n accurately when past-day counts are edited and ignores pre-warp counts', () => {
      const warp = {
        sarees_already_woven: 10,
        start_date: '2026-12-20',
        end_date: null,
      };
      const counts = [
        { loom_id: 'l1', count_date: '2026-12-19', sarees_count: 4 }, // before start_date -> ignored
        { loom_id: 'l1', count_date: '2026-12-20', sarees_count: 3 },
        { loom_id: 'l1', count_date: '2026-12-21', sarees_count: 5 },
      ];
      expect(calculateWarpSareesCount(warp, counts)).toBe(18);

      // Edit past-day count on 2026-12-20 from 3 to 6
      const editedCounts = [
        { loom_id: 'l1', count_date: '2026-12-19', sarees_count: 4 },
        { loom_id: 'l1', count_date: '2026-12-20', sarees_count: 6 },
        { loom_id: 'l1', count_date: '2026-12-21', sarees_count: 5 },
      ];
      expect(calculateWarpSareesCount(warp, editedCounts)).toBe(21);
    });
  });

  describe('Passbook running balance', () => {
    it('returns newest-first rows with chronological running balance and ignores soft-deleted', () => {
      const rows = buildPassbookRows([
        {
          id: 'e1',
          entry_date: '2026-12-20',
          created_at: '2026-12-20T09:00:00+05:30',
          type: 'given' as const,
          sarees_count: 50,
          rate_per_saree: 400,
          amount: 20000,
        },
        {
          id: 'e2',
          entry_date: '2026-12-21',
          created_at: '2026-12-21T10:00:00+05:30',
          type: 'received' as const,
          amount: 5000,
        },
        {
          id: 'e3',
          entry_date: '2026-12-22',
          created_at: '2026-12-22T11:00:00+05:30',
          type: 'deduction' as const,
          amount: 1000,
        },
        {
          id: 'e4',
          entry_date: '2026-12-23',
          created_at: '2026-12-23T11:00:00+05:30',
          type: 'received' as const,
          amount: 9999,
          deleted_at: '2026-12-23T12:00:00+05:30',
        },
      ]);

      expect(rows.map((r) => r.entry.id)).toEqual(['e3', 'e2', 'e1']);
      expect(rows.map((r) => r.runningBalance)).toEqual([14000, 15000, 20000]);
    });
  });

  describe('R-6: Weekly wages (Mon-Sun), advance cut & covering weaver', () => {
    it('matches exact example: 7@₹350 - ₹200 cut -> ₹2,250', () => {
      const result = calculateWeeklyWage({
        sarees: 7,
        rate: 350,
        advanceCut: 200,
        advanceGiven: 1000,
        otherWeeksAdvanceCut: 300,
      });
      expect(result.earned).toBe(2450);
      expect(result.toPay).toBe(2250);
      expect(result.pendingAdvanceBeforeCut).toBe(700);
      expect(result.pendingAdvanceAfterCut).toBe(500);
      expect(result.exceedsPendingAdvance).toBe(false);
    });

    it('warns when advance_cut exceeds pending advance', () => {
      const result = calculateWeeklyWage({
        sarees: 5,
        rate: 350,
        advanceCut: 600,
        advanceGiven: 1000,
        otherWeeksAdvanceCut: 500,
      });
      expect(result.pendingAdvanceBeforeCut).toBe(500);
      expect(result.pendingAdvanceAfterCut).toBe(-100);
      expect(result.exceedsPendingAdvance).toBe(true);
    });

    it('computes Mon-Sun week bounds including month rollover and Sunday edge case', () => {
      // Wednesday 2026-12-02 -> Mon 2026-11-30 to Sun 2026-12-06
      expect(getWeekBoundsMonSun('2026-12-02')).toEqual({
        weekStart: '2026-11-30',
        weekEnd: '2026-12-06',
      });
      // Sunday 2026-12-06 stays in same week
      expect(getWeekBoundsMonSun('2026-12-06')).toEqual({
        weekStart: '2026-11-30',
        weekEnd: '2026-12-06',
      });
      // Monday 2026-12-07 starts next week
      expect(getWeekBoundsMonSun('2026-12-07')).toEqual({
        weekStart: '2026-12-07',
        weekEnd: '2026-12-13',
      });
      expect(addDaysToDateStr('2026-11-30', 7)).toBe('2026-12-07');
    });

    it('credits covering weaver on the days they worked and ignores soft-deleted counts', () => {
      const counts = [
        { loom_id: 'l1', weaver_id: 'w-main', count_date: '2026-12-07', sarees_count: 3 },
        { loom_id: 'l1', weaver_id: 'w-cover', count_date: '2026-12-08', sarees_count: 2 },
        { loom_id: 'l1', weaver_id: 'w-cover', count_date: '2026-12-09', sarees_count: 4 },
        {
          loom_id: 'l1',
          weaver_id: 'w-cover',
          count_date: '2026-12-10',
          sarees_count: 5,
          deleted_at: '2026-12-11T10:00:00+05:30',
        },
        { loom_id: 'l1', weaver_id: 'w-cover', count_date: '2026-12-14', sarees_count: 3 }, // next week
      ];
      expect(getWeaverSareesForWeek('w-main', '2026-12-07', '2026-12-13', counts)).toBe(3);
      expect(getWeaverSareesForWeek('w-cover', '2026-12-07', '2026-12-13', counts)).toBe(6);
    });
  });

  describe('R-7 & R-8: Costs and Monthly Profit', () => {
    it('assigns cross-month wage week to month of week_end and computes both views', () => {
      const owed = [
        {
          type: 'given' as const,
          entry_date: '2026-12-05',
          sarees_count: 50,
          rate_per_saree: 600,
          amount: 30000,
        },
        {
          type: 'received' as const,
          entry_date: '2026-12-10',
          amount: 20000,
        },
        {
          type: 'given' as const,
          entry_date: '2026-11-28',
          sarees_count: 10,
          rate_per_saree: 600,
          amount: 6000,
        },
      ];
      const wageWeeks = [
        // Mon 2026-11-30 to Sun 2026-12-06 -> belongs to 2026-12
        { week_end: '2026-12-06', earned: 5000 },
        // Belongs to 2026-11 -> excluded from Dec
        { week_end: '2026-11-29', earned: 4000 },
        // Soft-deleted -> excluded
        { week_end: '2026-12-13', earned: 9999, deleted_at: '2026-12-14T09:00:00+05:30' },
      ];
      const expenses = [
        { expense_date: '2026-12-02', category: 'yarn' as const, amount: 8000 },
        { expense_date: '2026-12-04', category: 'electricity' as const, amount: 1500 },
        { expense_date: '2026-12-08', category: 'repairs' as const, amount: 500 },
        { expense_date: '2026-12-12', category: 'other' as const, amount: 1000 },
        { expense_date: '2026-11-25', category: 'yarn' as const, amount: 9000 },
      ];

      const dec = calculateMonthlyProfit('2026-12', owed, wageWeeks, expenses);
      expect(dec.givenValue).toBe(30000);
      expect(dec.receivedValue).toBe(20000);
      expect(dec.wagesEarned).toBe(5000);
      expect(dec.yarn).toBe(8000);
      expect(dec.electricity).toBe(1500);
      expect(dec.repairs).toBe(500);
      expect(dec.other).toBe(1000);
      expect(dec.totalCosts).toBe(16000);
      expect(dec.profitGivenView).toBe(14000);
      expect(dec.profitReceivedView).toBe(4000);
    });
  });

  describe('Weaver History & Recruitment summary', () => {
    it('computes sarees, days worked, avg/day, earned, paid, pending advance & ignores soft-deleted', () => {
      const history = calculateWeaverHistory(
        { id: 'w-1', advance_given: 2000 },
        [
          { id: 'd1', loom_id: 'l1', weaver_id: 'w-1', count_date: '2026-12-20', sarees_count: 3 },
          { id: 'd2', loom_id: 'l2', weaver_id: 'w-1', count_date: '2026-12-20', sarees_count: 2 }, // same day, 2 looms
          { id: 'd3', loom_id: 'l1', weaver_id: 'w-1', count_date: '2026-12-21', sarees_count: 4 },
          {
            id: 'd4',
            loom_id: 'l1',
            weaver_id: 'w-1',
            count_date: '2026-12-22',
            sarees_count: 10,
            deleted_at: '2026-12-23T09:00:00+05:30',
          },
          { id: 'd5', loom_id: 'l1', weaver_id: 'w-2', count_date: '2026-12-21', sarees_count: 5 },
        ],
        [
          {
            id: 'ww1',
            weaver_id: 'w-1',
            week_start: '2026-12-14',
            week_end: '2026-12-20',
            sarees_count: 5,
            earned: 1750,
            advance_cut: 500,
            to_pay: 1250,
            is_paid: true,
          },
          {
            id: 'ww2',
            weaver_id: 'w-1',
            week_start: '2026-12-21',
            week_end: '2026-12-27',
            sarees_count: 4,
            earned: 1400,
            advance_cut: 200,
            to_pay: 1200,
            is_paid: false,
          },
        ]
      );

      expect(history.totalSarees).toBe(9);
      expect(history.daysWorked).toBe(2);
      expect(history.avgSareesPerDay).toBe(4.5);
      expect(history.totalEarned).toBe(3150);
      expect(history.totalPaid).toBe(1250);
      expect(history.totalAdvanceCut).toBe(700);
      expect(history.pendingAdvance).toBe(1300);
      expect(history.lastWorkedDate).toBe('2026-12-21');
      expect(history.recentCounts).toHaveLength(3);
    });
  });

  describe('INR & Actor Formatting', () => {
    it('formats Indian Rupee numbers with lakh/crore grouping', () => {
      expect(formatINR(120000)).toBe('₹1,20,000');
      expect(formatINR(14000)).toBe('₹14,000');
      expect(formatINR(-5000)).toBe('-₹5,000');
    });

    it('formats actor attribution as username (Role) with role-only fallback', () => {
      const roles = { owner: 'Owner', helper: 'Helper' };
      expect(formatActor('Owner', 'narendra', roles)).toBe('narendra (Owner)');
      expect(formatActor('Helper', 'ramesh', roles)).toBe('ramesh (Helper)');
      expect(formatActor('Owner', null, roles)).toBe('Owner');
      expect(formatActor('Helper', '', { owner: 'యజమాని', helper: 'సహాయకుడు' })).toBe('సహాయకుడు');
    });
  });
});
