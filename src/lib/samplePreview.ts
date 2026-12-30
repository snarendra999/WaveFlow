/**
 * Optional 6-month sample weaving-unit dataset (inspired by Mudireddypalli power loom units).
 * Used ONLY when a user taps "Load Sample Data" in Offline Demo Mode to preview all 6 grand dashboards.
 */
import type { WeaveDatabase } from '../types/domain';
import { getTodayIST, nowISTISO } from './format';
import { shiftMonth } from './analytics';
import { addDaysToDateStr, getWeekBoundsMonSun } from './rules';

export function buildGrandSamplePreview(unitId = 'unit-ap-01'): WeaveDatabase {
  const now = nowISTISO();
  const today = getTodayIST();
  const curMonth = today.slice(0, 7);
  const months = [5, 4, 3, 2, 1, 0].map((d) => shiftMonth(curMonth, -d));

  const weavers = [
    { id: 'w-1', name: 'Raju', rate: 350, adv: 5000, village: 'Mudireddypalli' },
    { id: 'w-2', name: 'Lakshmi', rate: 360, adv: 3000, village: 'Mudireddypalli' },
    { id: 'w-3', name: 'Srinivas', rate: 350, adv: 6000, village: 'Hindupur' },
    { id: 'w-4', name: 'Padma', rate: 360, adv: 2500, village: 'Mudireddypalli' },
  ].map((w) => ({
    id: w.id,
    unit_id: unitId,
    name: w.name,
    village: w.village,
    default_rate_per_saree: w.rate,
    advance_given: w.adv,
    is_active: true,
    entered_by: 'Owner' as const,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  }));

  const looms = Array.from({ length: 8 }, (_, idx) => ({
    id: `loom-${idx + 1}`,
    unit_id: unitId,
    name: `Loom ${idx + 1}`,
    default_weaver_id: weavers[idx % weavers.length].id,
    is_active: true,
    sort_order: idx + 1,
    entered_by: 'Owner' as const,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  }));

  const warps = looms.slice(0, 6).map((l, idx) => ({
    id: `warp-${idx + 1}`,
    unit_id: unitId,
    loom_id: l.id,
    start_date: `${months[5]}-01`,
    end_date: null,
    sarees_already_woven: [14, 59, 32, 46, 22, 8][idx],
    blouse_pallu_colour: ['Gold Zari', 'Copper Border', 'Silver Zari', 'Temple Maroon', 'Peacock Green', 'Royal Blue'][idx],
    body_colours: ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Maroon'].slice(0, idx % 2 === 0 ? 6 : 4),
    status: 'active' as const,
    entered_by: 'Owner' as const,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  }));

  const daily_counts: WeaveDatabase['daily_counts'] = [];
  for (let d = 13; d >= 0; d--) {
    const dt = addDaysToDateStr(today, -d);
    for (let i = 0; i < looms.length; i++) {
      const count = ((d + i * 3) % 4) + 1;
      daily_counts.push({
        id: `dc-prev-${d}-${i}`,
        unit_id: unitId,
        loom_id: looms[i].id,
        weaver_id: weavers[i % weavers.length].id,
        count_date: dt,
        sarees_count: i === 7 && d % 3 === 0 ? 0 : count,
        entered_by: d % 2 === 0 ? 'Owner' : 'Helper',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
    }
  }

  const owed_entries: WeaveDatabase['owed_entries'] = [];
  const expenses: WeaveDatabase['expenses'] = [];
  const wage_weeks: WeaveDatabase['wage_weeks'] = [];
  const givenBatches = [110, 128, 120, 145, 138, 130];
  const receivedAmounts = [148000, 175000, 165000, 198000, 185000, 160000];
  const yarnSpend = [52000, 58000, 55000, 62000, 60000, 56000];
  const elecSpend = [14500, 15200, 14900, 16000, 15400, 15000];
  const repairSpend = [4500, 2200, 8800, 3500, 5100, 3800];
  const otherSpend = [2500, 3000, 2800, 3200, 2900, 2600];

  months.forEach((m, idx) => {
    // Seed realistic historical counts prior to the current warp month so "Sarees with you" stays positive.
    if (idx < 5) {
      for (let i = 0; i < looms.length; i++) {
        daily_counts.push({
          id: `dc-hist-${idx}-${i}`,
          unit_id: unitId,
          loom_id: looms[i].id,
          weaver_id: weavers[i % weavers.length].id,
          count_date: `${m}-15`,
          sarees_count: 14,
          entered_by: 'Owner',
          created_at: now,
          updated_at: now,
          deleted_at: null,
        });
      }
    }
    const rate = idx >= 3 ? 1600 : 1550;
    owed_entries.push({
      id: `owed-g-${idx}`,
      unit_id: unitId,
      entry_date: `${m}-12`,
      type: 'given',
      sarees_count: givenBatches[idx],
      rate_per_saree: rate,
      amount: givenBatches[idx] * rate,
      entered_by: 'Owner',
      notes: 'Silk saree batch',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    owed_entries.push({
      id: `owed-r-${idx}`,
      unit_id: unitId,
      entry_date: `${m}-22`,
      type: 'received',
      sarees_count: Math.round(receivedAmounts[idx] / rate),
      rate_per_saree: null,
      amount: receivedAmounts[idx],
      entered_by: 'Owner',
      notes: 'Buyer settlement',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    if (idx % 2 === 1) {
      owed_entries.push({
        id: `owed-d-${idx}`,
        unit_id: unitId,
        entry_date: `${m}-25`,
        type: 'deduction',
        sarees_count: null,
        rate_per_saree: null,
        amount: 3200,
        entered_by: 'Owner',
        notes: 'Returned border defect',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
    }

    expenses.push(
      {
        id: `exp-y-${idx}`,
        unit_id: unitId,
        expense_date: `${m}-04`,
        category: 'yarn',
        loom_id: null,
        amount: yarnSpend[idx],
        description: 'Silk warp & weft yarn',
        entered_by: 'Owner',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: `exp-e-${idx}`,
        unit_id: unitId,
        expense_date: `${m}-10`,
        category: 'electricity',
        loom_id: null,
        amount: elecSpend[idx],
        description: 'APSPDCL power bill',
        entered_by: 'Owner',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: `exp-r-${idx}`,
        unit_id: unitId,
        expense_date: `${m}-16`,
        category: 'repairs',
        loom_id: looms[idx % 4].id,
        amount: repairSpend[idx],
        description: 'Shuttle & motor belt service',
        entered_by: 'Helper',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      },
      {
        id: `exp-o-${idx}`,
        unit_id: unitId,
        expense_date: `${m}-19`,
        category: 'other',
        loom_id: null,
        amount: otherSpend[idx],
        description: 'Packaging & local transport',
        entered_by: 'Helper',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      }
    );

    weavers.forEach((w, wIdx) => {
      const bounds = getWeekBoundsMonSun(`${m}-14`);
      const sarees = 28 + idx * 2 + wIdx * 3;
      const earned = sarees * w.default_rate_per_saree;
      const cut = idx % 2 === 0 ? 500 : 0;
      wage_weeks.push({
        id: `ww-${idx}-${wIdx}`,
        unit_id: unitId,
        weaver_id: w.id,
        week_start: bounds.weekStart,
        week_end: bounds.weekEnd,
        sarees_count: sarees,
        rate_per_saree: w.default_rate_per_saree,
        earned,
        advance_cut: cut,
        to_pay: earned - cut,
        is_paid: !(idx === 5 && wIdx >= 2),
        entered_by: 'Owner',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
    });
  });

  const loans: WeaveDatabase['loans'] = [
    {
      id: 'loan-sbi-mudra',
      unit_id: unitId,
      lender_name: 'SBI Mudireddypalli — MUDRA Loan',
      loan_type: 'mudra',
      loom_id: null,
      principal_amount: 600000,
      interest_rate_pct: 9.5,
      monthly_emi: 19200,
      emi_due_day: 5,
      start_date: `${months[0]}-05`,
      tenure_months: 36,
      status: 'active',
      entered_by: 'Owner',
      notes: '4 new power looms machinery loan',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 'loan-apgb-loom',
      unit_id: unitId,
      lender_name: 'APGB Power Loom Equipment Loan',
      loan_type: 'bank',
      loom_id: 'loom-2',
      principal_amount: 350000,
      interest_rate_pct: 10.2,
      monthly_emi: 11300,
      emi_due_day: 10,
      start_date: `${months[0]}-10`,
      tenure_months: 36,
      status: 'active',
      entered_by: 'Owner',
      notes: 'Jacquard upgrade & motor',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
    {
      id: 'loan-coop-working',
      unit_id: unitId,
      lender_name: 'Weavers Co-op Society Loan',
      loan_type: 'cooperative',
      loom_id: null,
      principal_amount: 150000,
      interest_rate_pct: 8.5,
      monthly_emi: 6800,
      emi_due_day: 20,
      start_date: `${months[0]}-20`,
      tenure_months: 24,
      status: 'active',
      entered_by: 'Owner',
      notes: 'Silk yarn working capital',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    },
  ];

  const loan_payments: WeaveDatabase['loan_payments'] = [];
  months.forEach((m, idx) => {
    loan_payments.push({
      id: `lp-sbi-${idx}`,
      unit_id: unitId,
      loan_id: 'loan-sbi-mudra',
      payment_date: `${m}-05`,
      for_month: m,
      amount: 19200,
      principal_part: 14500 + idx * 120,
      interest_part: 4700 - idx * 120,
      entered_by: 'Owner',
      notes: 'Auto-debit EMI',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    if (idx < 5) {
      loan_payments.push({
        id: `lp-apgb-${idx}`,
        unit_id: unitId,
        loan_id: 'loan-apgb-loom',
        payment_date: `${m}-10`,
        for_month: m,
        amount: 11300,
        principal_part: 8350 + idx * 80,
        interest_part: 2950 - idx * 80,
        entered_by: 'Owner',
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
    }
    loan_payments.push({
      id: `lp-coop-${idx}`,
      unit_id: unitId,
      loan_id: 'loan-coop-working',
      payment_date: `${m}-19`,
      for_month: m,
      amount: 6800,
      principal_part: 5750 + idx * 50,
      interest_part: 1050 - idx * 50,
      entered_by: 'Owner',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
  });

  return {
    looms,
    weavers,
    daily_counts,
    warps,
    owed_entries,
    expenses,
    wage_weeks,
    to_buy: [],
    loans,
    loan_payments,
    activity_log: [
      {
        id: 'act-prev-1',
        unit_id: unitId,
        action: 'create',
        entity: 'loan_payment',
        entity_id: 'lp-sbi-5',
        summary: 'SBI Mudireddypalli EMI paid',
        old_value: null,
        new_value: '₹19,200',
        entered_by: 'Owner',
        created_at: now,
      },
    ],
  };
}
