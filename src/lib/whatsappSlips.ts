/**
 * One-tap WhatsApp slip builders (EN & TE) using standard wa.me deep links.
 * Zero paid API cost; works on Android, iPhone, and Desktop WhatsApp.
 */
import type { OwedEntry, WageWeek, Weaver } from '../types/domain';
import type { Language } from '../i18n';
import { formatINR } from './format';

export function buildWhatsAppUrl(message: string, phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  let target = '';
  if (digits.length === 10) {
    target = `91${digits}`;
  } else if (digits.length >= 11 && digits.length <= 15) {
    target = digits;
  }
  const encoded = encodeURIComponent(message);
  return target ? `https://wa.me/${target}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function formatBuyerBalanceSlip(params: {
  lang: Language;
  orgName: string;
  date: string;
  balance: number;
  totalGivenSarees: number;
  paidSareesText: string;
  pendingSareesText: string;
}): string {
  const { lang, orgName, date, balance, totalGivenSarees, paidSareesText, pendingSareesText } = params;
  if (lang === 'te') {
    return [
      `*${orgName}*`,
      `వ్యాపారి బాకీ సారాంశం (${date})`,
      `------------------------`,
      `ఇచ్చిన చీరలు: ${totalGivenSarees}`,
      `చెల్లించినవి: ${paidSareesText}`,
      `బాకీ చీరలు: ${pendingSareesText}`,
      `*మొత్తం వ్యాపారి బాకీ: ${formatINR(balance)}*`,
      `------------------------`,
      `Weave యాప్ ద్వారా పంపబడింది`,
    ].join('\n');
  }
  return [
    `*${orgName}*`,
    `Buyer Balance Summary (${date})`,
    `------------------------`,
    `Sarees Given: ${totalGivenSarees}`,
    `Paid: ${paidSareesText}`,
    `Pending: ${pendingSareesText}`,
    `*Total Balance Owed: ${formatINR(balance)}*`,
    `------------------------`,
    `Sent via Weave`,
  ].join('\n');
}

export function formatBuyerEntrySlip(params: {
  lang: Language;
  orgName: string;
  entry: OwedEntry;
  effectiveAmount: number;
  runningBalance: number;
}): string {
  const { lang, orgName, entry, effectiveAmount, runningBalance } = params;
  const isGiven = entry.type === 'given';
  const isReceived = entry.type === 'received';

  const typeLabel =
    lang === 'te'
      ? isGiven
        ? 'ఇచ్చిన చీరలు'
        : isReceived
          ? 'అందిన డబ్బు'
          : 'తగ్గింపు / రిటర్న్'
      : isGiven
        ? 'Sarees Given'
        : isReceived
          ? 'Cash Received'
          : 'Return / Cut';

  const lines: string[] = [
    `*${orgName}*`,
    `${typeLabel} — ${entry.entry_date}`,
    `------------------------`,
  ];

  if (isGiven && entry.sarees_count != null && entry.rate_per_saree != null) {
    lines.push(
      lang === 'te'
        ? `చీరలు: ${entry.sarees_count} × ${formatINR(entry.rate_per_saree)}`
        : `Qty: ${entry.sarees_count} × ${formatINR(entry.rate_per_saree)}`
    );
  }
  if (isReceived && entry.sarees_count != null && entry.sarees_count > 0) {
    lines.push(
      lang === 'te'
        ? `చెల్లించిన చీరలు: ${entry.sarees_count}`
        : `Paid for sarees: ${entry.sarees_count}`
    );
  }
  lines.push(
    lang === 'te'
      ? `మొత్తం: ${isGiven ? '+' : '-'}${formatINR(effectiveAmount)}`
      : `Amount: ${isGiven ? '+' : '-'}${formatINR(effectiveAmount)}`
  );
  if (entry.notes) {
    lines.push(lang === 'te' ? `గమనిక: ${entry.notes}` : `Notes: ${entry.notes}`);
  }
  lines.push(
    lang === 'te'
      ? `*ఈ ఎంట్రీ తర్వాత బాకీ: ${formatINR(runningBalance)}*`
      : `*Balance After: ${formatINR(runningBalance)}*`
  );
  lines.push(`------------------------`);
  lines.push(lang === 'te' ? `Weave యాప్ ద్వారా పంపబడింది` : `Sent via Weave`);
  return lines.join('\n');
}

export function formatWeaverWageSlip(params: {
  lang: Language;
  orgName: string;
  weaver: Weaver;
  weekStart: string;
  weekEnd: string;
  sarees: number;
  rate: number;
  earned: number;
  advanceCut: number;
  toPay: number;
  isPaid: boolean;
  savedRow?: WageWeek | null;
}): string {
  const {
    lang,
    orgName,
    weaver,
    weekStart,
    weekEnd,
    sarees,
    rate,
    earned,
    advanceCut,
    toPay,
    isPaid,
  } = params;

  if (lang === 'te') {
    return [
      `*${orgName}*`,
      `వారపు కూలీ స్లిప్`,
      `కార్మికుడు: *${weaver.name}*`,
      `వారం: ${weekStart} నుండి ${weekEnd}`,
      `------------------------`,
      `చీరలు: ${sarees} × ${formatINR(rate)} = ${formatINR(earned)}`,
      `అడ్వాన్స్ కట్: -${formatINR(advanceCut)}`,
      `*ఇవ్వాల్సిన మొత్తం: ${formatINR(toPay)}*`,
      `స్థితి: ${isPaid ? 'చెల్లించబడింది ✅' : 'పెండింగ్ ⏳'}`,
      `------------------------`,
      `Weave యాప్ ద్వారా పంపబడింది`,
    ].join('\n');
  }
  return [
    `*${orgName}*`,
    `Weekly Wage Slip`,
    `Weaver: *${weaver.name}*`,
    `Week: ${weekStart} to ${weekEnd}`,
    `------------------------`,
    `Sarees: ${sarees} × ${formatINR(rate)} = ${formatINR(earned)}`,
    `Advance Cut: -${formatINR(advanceCut)}`,
    `*Net To Pay: ${formatINR(toPay)}*`,
    `Status: ${isPaid ? 'Paid ✅' : 'Pending ⏳'}`,
    `------------------------`,
    `Sent via Weave`,
  ].join('\n');
}
