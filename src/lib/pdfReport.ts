/**
 * Telugu-safe printable PDF Monthly Report using native browser A4 print stylesheet.
 * Renders crisp Noto Sans Telugu without bloated PDF libraries.
 */
import type { WeaveDatabase } from '../types/domain';
import type { Language } from '../i18n';
import { calculateAmountOwed, calculateMonthlyProfit } from './rules';
import { formatINR, getTodayIST } from './format';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openMonthlyPdfReport(params: {
  db: WeaveDatabase;
  month: string; // YYYY-MM
  orgName: string;
  ownerName: string;
  lang: Language;
}): boolean {
  if (typeof window === 'undefined') return false;
  const { db, month, orgName, ownerName, lang } = params;
  const isTe = lang === 'te';

  const profit = calculateMonthlyProfit(month, db.owed_entries, db.wage_weeks, db.expenses);
  const overallBalance = calculateAmountOwed(db.owed_entries);

  const monthCounts = db.daily_counts.filter((d) => !d.deleted_at && d.count_date.startsWith(month));
  const totalSareesMade = monthCounts.reduce((s, d) => s + d.sarees_count, 0);

  const monthOwed = db.owed_entries
    .filter((e) => !e.deleted_at && e.entry_date.startsWith(month))
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

  const monthWages = db.wage_weeks
    .filter((w) => !w.deleted_at && w.week_end.startsWith(month))
    .sort((a, b) => a.week_end.localeCompare(b.week_end));

  const monthExpenses = db.expenses
    .filter((e) => !e.deleted_at && e.expense_date.startsWith(month))
    .sort((a, b) => a.expense_date.localeCompare(b.expense_date));

  const monthLoanPayments = db.loan_payments
    .filter((p) => !p.deleted_at && p.payment_date.startsWith(month))
    .sort((a, b) => a.payment_date.localeCompare(b.payment_date));
  const totalEmisPaid = monthLoanPayments.reduce((s, p) => s + p.amount, 0);

  const weaverMap = new Map(db.weavers.map((w) => [w.id, w.name]));
  const loanMap = new Map(db.loans.map((l) => [l.id, l.lender_name]));
  const activeLooms = db.looms.filter((l) => !l.deleted_at && l.is_active);
  const sareesGivenMonth = monthOwed
    .filter((e) => e.type === 'given')
    .reduce((s, e) => s + (e.sarees_count ?? 0), 0);

  const owedRows = monthOwed.length
    ? monthOwed
        .map(
          (e) => `<tr>
            <td>${escapeHtml(e.entry_date)}</td>
            <td>${escapeHtml(e.type.toUpperCase())}</td>
            <td class="num">${e.sarees_count ?? '-'}</td>
            <td class="num">${e.rate_per_saree != null ? formatINR(e.rate_per_saree) : '-'}</td>
            <td class="num">${formatINR(e.amount)}</td>
            <td>${escapeHtml(e.notes ?? '')}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="6" class="empty">${isTe ? 'ఈ నెలలో ఎంట్రీలు లేవు' : 'No entries this month'}</td></tr>`;

  const wageRows = monthWages.length
    ? monthWages
        .map(
          (w) => `<tr>
            <td>${escapeHtml(w.week_start)} → ${escapeHtml(w.week_end)}</td>
            <td>${escapeHtml(weaverMap.get(w.weaver_id) ?? w.weaver_id)}</td>
            <td class="num">${w.sarees_count}</td>
            <td class="num">${formatINR(w.rate_per_saree)}</td>
            <td class="num">${formatINR(w.earned)}</td>
            <td class="num">-${formatINR(w.advance_cut)}</td>
            <td class="num"><strong>${formatINR(w.to_pay)}</strong></td>
            <td>${w.is_paid ? (isTe ? 'చెల్లించబడింది' : 'Paid') : (isTe ? 'పెండింగ్' : 'Pending')}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="8" class="empty">${isTe ? 'ఈ నెలలో కూలీల వివరాలు లేవు' : 'No wage weeks ending this month'}</td></tr>`;

  const expenseRows = monthExpenses.length
    ? monthExpenses
        .map(
          (e) => `<tr>
            <td>${escapeHtml(e.expense_date)}</td>
            <td>${escapeHtml(e.category.toUpperCase())}</td>
            <td>${escapeHtml(e.description)}</td>
            <td class="num">${formatINR(e.amount)}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="4" class="empty">${isTe ? 'ఈ నెలలో ఖర్చులు లేవు' : 'No expenses this month'}</td></tr>`;

  const loanRows = monthLoanPayments.length
    ? monthLoanPayments
        .map(
          (p) => `<tr>
            <td>${escapeHtml(p.payment_date)}</td>
            <td>${escapeHtml(loanMap.get(p.loan_id) ?? p.loan_id)}</td>
            <td>${escapeHtml(p.for_month)}</td>
            <td class="num">${formatINR(p.principal_part)}</td>
            <td class="num">${formatINR(p.interest_part)}</td>
            <td class="num"><strong>${formatINR(p.amount)}</strong></td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="6" class="empty">${isTe ? 'ఈ నెలలో EMI చెల్లింపులు లేవు' : 'No EMI payments this month'}</td></tr>`;

  const html = `<!doctype html>
<html lang="${isTe ? 'te' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(orgName)} — ${escapeHtml(month)} Report</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 24px;
      font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', system-ui, sans-serif;
      color: #0F172A; background: #F8FAFC;
      font-size: 12px; line-height: 1.45;
    }
    .sheet {
      max-width: 900px; margin: 0 auto; background: #fff;
      padding: 28px; border: 1px solid #E2E8F0; border-radius: 12px;
    }
    .toolbar { max-width: 900px; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 10px; }
    .btn {
      background: #1A1B4B; color: #fff; border: 0; border-radius: 8px;
      padding: 10px 18px; font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .btn-ghost { background: #E2E8F0; color: #0F172A; }
    .hdr {
      display: flex; justify-content: space-between; align-items: flex-start;
      border-bottom: 3px solid #1A1B4B; padding-bottom: 14px; margin-bottom: 18px;
    }
    .hdr h1 { margin: 0; font-size: 22px; color: #1A1B4B; }
    .hdr .sub { margin-top: 4px; color: #475569; font-size: 12px; }
    .meta { text-align: right; color: #475569; font-size: 11px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px 12px; background: #F8FAFC; }
    .kpi .lbl { font-size: 10px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi .val { margin-top: 4px; font-size: 16px; font-weight: 800; color: #0F172A; }
    .kpi.pos .val { color: #15803D; }
    .kpi.neg .val { color: #B91C1C; }
    h2 { margin: 18px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.4px; color: #1A1B4B; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
    th { background: #F1F5F9; font-size: 11px; font-weight: 700; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.empty { text-align: center; color: #64748B; font-style: italic; padding: 12px; }
    .foot { margin-top: 22px; font-size: 10px; color: #64748B; text-align: center; border-top: 1px solid #E2E8F0; padding-top: 10px; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: 0; border-radius: 0; padding: 0; max-width: none; }
      .no-print { display: none !important; }
      .kpi { break-inside: avoid; }
      table, tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <button class="btn btn-ghost" onclick="window.close()">${isTe ? 'మూసివేయండి' : 'Close'}</button>
    <button class="btn" onclick="window.print()">${isTe ? 'PDF సేవ్ / ప్రింట్' : 'Print / Save as PDF'}</button>
  </div>
  <div class="sheet">
    <div class="hdr">
      <div>
        <h1>${escapeHtml(orgName)}</h1>
        <div class="sub">${isTe ? 'నెలవారీ వ్యాపార నివేదిక' : 'Monthly Business Report'} • <strong>${escapeHtml(month)}</strong></div>
      </div>
      <div class="meta">
        <div>${isTe ? 'యజమాని' : 'Owner'}: <strong>${escapeHtml(ownerName)}</strong></div>
        <div>${isTe ? 'సక్రియ మగ్గాలు' : 'Active Looms'}: <strong>${activeLooms.length}</strong></div>
        <div>${isTe ? 'తేదీ' : 'Generated'}: ${escapeHtml(getTodayIST())}</div>
      </div>
    </div>

    <div class="grid">
      <div class="kpi"><div class="lbl">${isTe ? 'తయారైన చీరలు' : 'Sarees Made'}</div><div class="val">${totalSareesMade}</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'ఇచ్చిన చీరలు' : 'Sarees Given'}</div><div class="val">${sareesGivenMonth} (${formatINR(profit.givenValue)})</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'అందిన డబ్బు' : 'Cash Received'}</div><div class="val">${formatINR(profit.receivedValue)}</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'ప్రస్తుత వ్యాపారి బాకీ' : 'Current Buyer Balance'}</div><div class="val">${formatINR(overallBalance)}</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'నేత కూలీలు' : 'Weaver Wages'}</div><div class="val">${formatINR(profit.wagesEarned)}</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'మొత్తం ఖర్చులు' : 'Total Costs'}</div><div class="val">${formatINR(profit.totalCosts)}</div></div>
      <div class="kpi"><div class="lbl">${isTe ? 'బ్యాంక్ EMI లు' : 'Bank EMIs Paid'}</div><div class="val">${formatINR(totalEmisPaid)}</div></div>
      <div class="kpi ${profit.profitGivenView >= 0 ? 'pos' : 'neg'}"><div class="lbl">${isTe ? 'లాభం (ఇచ్చిన ప్రకారం)' : 'Profit (Given View)'}</div><div class="val">${profit.profitGivenView > 0 ? '+' : ''}${formatINR(profit.profitGivenView)}</div></div>
    </div>

    <h2>${isTe ? 'వ్యాపారి పాస్‌బుక్' : 'Buyer Passbook'} (${monthOwed.length})</h2>
    <table>
      <thead><tr><th>${isTe ? 'తేదీ' : 'Date'}</th><th>${isTe ? 'రకం' : 'Type'}</th><th class="num">${isTe ? 'చీరలు' : 'Qty'}</th><th class="num">${isTe ? 'రేటు' : 'Rate'}</th><th class="num">${isTe ? 'మొత్తం' : 'Amount'}</th><th>${isTe ? 'గమనిక' : 'Notes'}</th></tr></thead>
      <tbody>${owedRows}</tbody>
    </table>

    <h2>${isTe ? 'నేత కూలీలు' : 'Weaver Wages'} (${monthWages.length})</h2>
    <table>
      <thead><tr><th>${isTe ? 'వారం' : 'Week'}</th><th>${isTe ? 'కార్మికుడు' : 'Weaver'}</th><th class="num">${isTe ? 'చీరలు' : 'Qty'}</th><th class="num">${isTe ? 'రేటు' : 'Rate'}</th><th class="num">${isTe ? 'సంపాదన' : 'Earned'}</th><th class="num">${isTe ? 'అడ్వాన్స్ కట్' : 'Adv Cut'}</th><th class="num">${isTe ? 'చెల్లించాల్సినది' : 'To Pay'}</th><th>${isTe ? 'స్థితి' : 'Status'}</th></tr></thead>
      <tbody>${wageRows}</tbody>
    </table>

    <h2>${isTe ? 'ఖర్చులు' : 'Expenses'} (${monthExpenses.length})</h2>
    <table>
      <thead><tr><th>${isTe ? 'తేదీ' : 'Date'}</th><th>${isTe ? 'వర్గం' : 'Category'}</th><th>${isTe ? 'వివరాలు' : 'Description'}</th><th class="num">${isTe ? 'మొత్తం' : 'Amount'}</th></tr></thead>
      <tbody>${expenseRows}</tbody>
    </table>

    <h2>${isTe ? 'బ్యాంక్ లోన్ EMI చెల్లింపులు' : 'Bank Loan EMI Payments'} (${monthLoanPayments.length})</h2>
    <table>
      <thead><tr><th>${isTe ? 'తేదీ' : 'Date'}</th><th>${isTe ? 'లోన్' : 'Lender'}</th><th>${isTe ? 'నెల' : 'For Month'}</th><th class="num">${isTe ? 'అసలు' : 'Principal'}</th><th class="num">${isTe ? 'వడ్డీ' : 'Interest'}</th><th class="num">${isTe ? 'మొత్తం' : 'Total'}</th></tr></thead>
      <tbody>${loanRows}</tbody>
    </table>

    <div class="foot">
      ${isTe ? 'Weave — పవర్ లూమ్ ఖాతా పుస్తకం ద్వారా రూపొందించబడింది' : 'Generated by Weave — Power Loom Notebook'} • ${isTe ? 'అందిన ప్రకారం లాభం' : 'Profit (Received View)'}: <strong>${profit.profitReceivedView > 0 ? '+' : ''}${formatINR(profit.profitReceivedView)}</strong>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=780');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
