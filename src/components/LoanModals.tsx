import React, { useEffect, useState } from 'react';
import { Landmark, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { getTodayIST, formatINR } from '../lib/format';
import { suggestEmiSplit } from '../lib/analytics';
import type { BankLoan, LoanType, Loom } from '../types/domain';

interface LoanFormModalProps {
  open: boolean;
  existingLoan: BankLoan | null;
  looms: Loom[];
  onClose: () => void;
  onSave: (data: {
    id?: string;
    lenderName: string;
    loanType: LoanType;
    loomId: string | null;
    principalAmount: number;
    interestRatePct: number;
    monthlyEmi: number;
    emiDueDay: number;
    startDate: string;
    tenureMonths: number;
    status: 'active' | 'closed';
    notes?: string;
  }) => void;
}

export function LoanFormModal({
  open,
  existingLoan,
  looms,
  onClose,
  onSave,
}: LoanFormModalProps) {
  const { t } = useI18n();
  const [lenderName, setLenderName] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('mudra');
  const [loomId, setLoomId] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRatePct, setInterestRatePct] = useState('9.5');
  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [emiDueDay, setEmiDueDay] = useState('5');
  const [tenureMonths, setTenureMonths] = useState('36');
  const [startDate, setStartDate] = useState(getTodayIST);
  const [status, setStatus] = useState<'active' | 'closed'>('active');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingLoan) {
      setLenderName(existingLoan.lender_name);
      setLoanType(existingLoan.loan_type);
      setLoomId(existingLoan.loom_id ?? '');
      setPrincipalAmount(String(existingLoan.principal_amount));
      setInterestRatePct(String(existingLoan.interest_rate_pct));
      setMonthlyEmi(String(existingLoan.monthly_emi));
      setEmiDueDay(String(existingLoan.emi_due_day));
      setTenureMonths(String(existingLoan.tenure_months));
      setStartDate(existingLoan.start_date);
      setStatus(existingLoan.status);
      setNotes(existingLoan.notes ?? '');
    } else {
      setLenderName('');
      setLoanType('mudra');
      setLoomId('');
      setPrincipalAmount('');
      setInterestRatePct('9.5');
      setMonthlyEmi('');
      setEmiDueDay('5');
      setTenureMonths('36');
      setStartDate(getTodayIST());
      setStatus('active');
      setNotes('');
    }
  }, [open, existingLoan]);

  if (!open) return null;

  const loanTypes: { id: LoanType; label: string }[] = [
    { id: 'bank', label: t.dashboards.typeBank },
    { id: 'mudra', label: t.dashboards.typeMudra },
    { id: 'cooperative', label: t.dashboards.typeCoop },
    { id: 'private', label: t.dashboards.typePrivate },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number.parseFloat(principalAmount || '0') || 0;
    const emi = Number.parseFloat(monthlyEmi || '0') || 0;
    if (!lenderName.trim() || p <= 0 || emi <= 0) {
      setError(t.dashboards.errorLoanRequired);
      return;
    }
    onSave({
      id: existingLoan?.id,
      lenderName: lenderName.trim(),
      loanType,
      loomId: loomId || null,
      principalAmount: p,
      interestRatePct: Math.max(0, Number.parseFloat(interestRatePct || '0') || 0),
      monthlyEmi: emi,
      emiDueDay: Math.min(31, Math.max(1, Number.parseInt(emiDueDay || '5', 10) || 5)),
      startDate,
      tenureMonths: Math.max(1, Number.parseInt(tenureMonths || '36', 10) || 36),
      status,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existingLoan ? t.dashboards.editLoan : t.dashboards.addLoan}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold">
              {existingLoan ? t.dashboards.editLoan : t.dashboards.addLoan}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.cancel}
            className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-3"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="loan-lender" className="mb-1 block text-sm font-semibold">
              {t.dashboards.lenderLabel}
            </label>
            <input
              id="loan-lender"
              type="text"
              value={lenderName}
              onChange={(e) => setLenderName(e.target.value)}
              placeholder={t.dashboards.lenderPlaceholder}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {loanTypes.map((lt) => (
              <button
                key={lt.id}
                type="button"
                aria-pressed={loanType === lt.id}
                onClick={() => setLoanType(lt.id)}
                className={`touch-target rounded-xl border px-2 py-2 text-xs font-bold transition ${
                  loanType === lt.id
                    ? 'border-violet-700 bg-violet-700 text-white'
                    : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                }`}
              >
                {lt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="loan-principal" className="mb-1 block text-sm font-semibold">
                {t.dashboards.principalLabel}
              </label>
              <input
                id="loan-principal"
                type="number"
                inputMode="decimal"
                min={1}
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                placeholder="500000"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base font-bold"
              />
            </div>
            <div>
              <label htmlFor="loan-emi" className="mb-1 block text-sm font-semibold">
                {t.dashboards.monthlyEmiLabel}
              </label>
              <input
                id="loan-emi"
                type="number"
                inputMode="decimal"
                min={1}
                value={monthlyEmi}
                onChange={(e) => setMonthlyEmi(e.target.value)}
                placeholder="16000"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="loan-rate" className="mb-1 block text-xs font-semibold">
                {t.dashboards.interestRateLabel}
              </label>
              <input
                id="loan-rate"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0}
                value={interestRatePct}
                onChange={(e) => setInterestRatePct(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base"
              />
            </div>
            <div>
              <label htmlFor="loan-due-day" className="mb-1 block text-xs font-semibold">
                {t.dashboards.dueDayLabel}
              </label>
              <input
                id="loan-due-day"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={emiDueDay}
                onChange={(e) => setEmiDueDay(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base"
              />
            </div>
            <div>
              <label htmlFor="loan-tenure" className="mb-1 block text-xs font-semibold">
                {t.dashboards.tenureLabel}
              </label>
              <input
                id="loan-tenure"
                type="number"
                inputMode="numeric"
                min={1}
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="loan-start" className="mb-1 block text-sm font-semibold">
                {t.dashboards.startDateLabel}
              </label>
              <input
                id="loan-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="loan-loom" className="mb-1 block text-sm font-semibold">
                {t.expenses.loomLabel}
              </label>
              <select
                id="loan-loom"
                value={loomId}
                onChange={(e) => setLoomId(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              >
                <option value="">{t.expenses.allLooms}</option>
                {looms.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {existingLoan && (
            <div className="grid grid-cols-2 gap-2">
              {(['active', 'closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={status === st}
                  onClick={() => setStatus(st)}
                  className={`touch-target rounded-xl border px-3 py-2 text-sm font-bold ${
                    status === st
                      ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                      : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                  }`}
                >
                  {st === 'active' ? t.dashboards.statusActive : t.dashboards.statusClosed}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.common.notes}
            aria-label={t.common.notes}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
          />

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-gradient-to-r from-violet-700 to-indigo-900 px-5 py-3 text-base font-bold text-white shadow-md"
          >
            {t.common.save}
          </button>
        </form>
      </div>
    </div>
  );
}

interface PayEmiModalProps {
  loan: BankLoan | null;
  remainingBalance: number;
  onClose: () => void;
  onSubmit: (data: {
    loanId: string;
    paymentDate: string;
    forMonth: string;
    amount: number;
    principalPart: number;
    interestPart: number;
    notes?: string;
  }) => void;
}

export function PayEmiModal({
  loan,
  remainingBalance,
  onClose,
  onSubmit,
}: PayEmiModalProps) {
  const { t } = useI18n();
  const [paymentDate, setPaymentDate] = useState(getTodayIST);
  const [forMonth, setForMonth] = useState(() => getTodayIST().slice(0, 7));
  const [amount, setAmount] = useState('');
  const [principalPart, setPrincipalPart] = useState('');
  const [interestPart, setInterestPart] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loan) return;
    const today = getTodayIST();
    setPaymentDate(today);
    setForMonth(today.slice(0, 7));
    setAmount(String(loan.monthly_emi));
    const split = suggestEmiSplit(loan, remainingBalance, loan.monthly_emi);
    setPrincipalPart(String(split.principalPart));
    setInterestPart(String(split.interestPart));
    setNotes('');
    setError(null);
  }, [loan, remainingBalance]);

  if (!loan) return null;

  const handleAmountChange = (val: string) => {
    setAmount(val);
    const parsed = Number.parseFloat(val || '0') || 0;
    const split = suggestEmiSplit(loan, remainingBalance, parsed);
    setPrincipalPart(String(split.principalPart));
    setInterestPart(String(split.interestPart));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = Number.parseFloat(amount || '0') || 0;
    if (parsedAmt <= 0) {
      setError(t.dashboards.errorPaymentAmount);
      return;
    }
    const p = Math.max(0, Number.parseFloat(principalPart || '0') || 0);
    const i = Math.max(0, Number.parseFloat(interestPart || '0') || 0);
    onSubmit({
      loanId: loan.id,
      paymentDate,
      forMonth,
      amount: parsedAmt,
      principalPart: p,
      interestPart: i,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.dashboards.payEmi}
        className="w-full max-w-md rounded-t-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">{t.dashboards.payEmi}</h2>
            <p className="text-xs text-[var(--weave-text-muted)]">
              {loan.lender_name} • {t.dashboards.remainingBalance}: {formatINR(remainingBalance)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.cancel}
            className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-3"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="emi-date" className="mb-1 block text-sm font-semibold">
                {t.dashboards.paymentDateLabel}
              </label>
              <input
                id="emi-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="emi-month" className="mb-1 block text-sm font-semibold">
                {t.dashboards.forMonthLabel}
              </label>
              <input
                id="emi-month"
                type="month"
                value={forMonth}
                onChange={(e) => setForMonth(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="emi-amount" className="mb-1 block text-sm font-semibold">
              {t.owed.amountLabel}
            </label>
            <input
              id="emi-amount"
              type="number"
              inputMode="decimal"
              min={1}
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-xl font-extrabold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="emi-principal" className="mb-1 block text-xs font-semibold">
                {t.dashboards.principalPartLabel}
              </label>
              <input
                id="emi-principal"
                type="number"
                inputMode="decimal"
                min={0}
                value={principalPart}
                onChange={(e) => setPrincipalPart(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2 text-base font-bold"
              />
            </div>
            <div>
              <label htmlFor="emi-interest" className="mb-1 block text-xs font-semibold">
                {t.dashboards.interestPartLabel}
              </label>
              <input
                id="emi-interest"
                type="number"
                inputMode="decimal"
                min={0}
                value={interestPart}
                onChange={(e) => setInterestPart(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2 text-base font-bold"
              />
            </div>
          </div>

          {(() => {
            const total = Number.parseFloat(amount || '0') || 0;
            const splitSum =
              (Number.parseFloat(principalPart || '0') || 0) +
              (Number.parseFloat(interestPart || '0') || 0);
            if (total > 0 && Math.abs(splitSum - total) > 1) {
              return (
                <p
                  role="status"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  {t.dashboards.emiSplitMismatch}: {formatINR(splitSum)} ≠ {formatINR(total)}
                </p>
              );
            }
            return null;
          })()}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.common.notes}
            aria-label={t.common.notes}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
          />

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3 text-base font-bold text-white shadow-md"
          >
            {t.common.save}
          </button>
        </form>
      </div>
    </div>
  );
}
