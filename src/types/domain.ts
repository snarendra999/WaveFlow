import type { EnteredBy } from '../context/AuthContext';

export interface BaseRecord {
  id: string;
  unit_id: string;
  created_at: string; // IST ISO
  updated_at: string; // IST ISO
  deleted_at: string | null;
  entered_by: EnteredBy;
  entered_by_name?: string | null;
  notes?: string;
}

export interface Loom extends BaseRecord {
  name: string;
  default_weaver_id: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface Weaver extends BaseRecord {
  name: string;
  phone?: string | null;
  village?: string | null;
  joined_date?: string | null;
  left_date?: string | null;
  default_rate_per_saree: number;
  advance_given: number;
  is_active: boolean;
}

export interface DailyCount extends BaseRecord {
  loom_id: string;
  weaver_id: string | null;
  count_date: string; // YYYY-MM-DD (IST)
  sarees_count: number;
}

export interface Warp extends BaseRecord {
  loom_id: string;
  start_date: string; // YYYY-MM-DD (IST)
  end_date: string | null; // YYYY-MM-DD when finished
  sarees_already_woven: number;
  blouse_pallu_colour: string;
  body_colours: string[]; // 1..6 free-text strings
  status: 'active' | 'finished';
}

export interface OwedEntry extends BaseRecord {
  entry_date: string; // YYYY-MM-DD (IST)
  type: 'given' | 'received' | 'deduction';
  sarees_count: number | null;
  rate_per_saree: number | null;
  amount: number;
}

export type ExpenseCategory = 'yarn' | 'electricity' | 'repairs' | 'other' | 'wages';

export interface Expense extends BaseRecord {
  expense_date: string; // YYYY-MM-DD (IST)
  category: ExpenseCategory;
  loom_id: string | null; // null = All looms
  amount: number;
  description: string;
}

export interface WageWeek extends BaseRecord {
  weaver_id: string;
  week_start: string; // Monday YYYY-MM-DD
  week_end: string; // Sunday YYYY-MM-DD
  sarees_count: number;
  rate_per_saree: number;
  earned: number;
  advance_cut: number;
  to_pay: number;
  is_paid: boolean;
}

export interface ToBuyItem extends BaseRecord {
  item_name: string;
  is_bought: boolean;
  expense_id: string | null;
}

export type LoanType = 'bank' | 'mudra' | 'cooperative' | 'private';

export interface BankLoan extends BaseRecord {
  lender_name: string;
  loan_type: LoanType;
  loom_id: string | null; // null = All / unit machinery loan
  principal_amount: number;
  interest_rate_pct: number;
  monthly_emi: number;
  emi_due_day: number; // 1..31
  start_date: string; // YYYY-MM-DD (IST)
  tenure_months: number;
  status: 'active' | 'closed';
}

export interface LoanPayment extends BaseRecord {
  loan_id: string;
  payment_date: string; // YYYY-MM-DD (IST)
  for_month: string; // YYYY-MM
  amount: number;
  principal_part: number;
  interest_part: number;
}

export interface ActivityLogEntry {
  id: string;
  unit_id: string;
  action: 'create' | 'update' | 'delete' | 'finish';
  entity:
    | 'loom'
    | 'weaver'
    | 'daily_count'
    | 'warp'
    | 'owed_entry'
    | 'expense'
    | 'wage_week'
    | 'to_buy'
    | 'loan'
    | 'loan_payment';
  entity_id: string;
  summary: string;
  old_value?: string | null;
  new_value?: string | null;
  entered_by: EnteredBy;
  entered_by_name?: string | null;
  created_at: string; // IST ISO
}

export interface WeaveDatabase {
  looms: Loom[];
  weavers: Weaver[];
  daily_counts: DailyCount[];
  warps: Warp[];
  owed_entries: OwedEntry[];
  expenses: Expense[];
  wage_weeks: WageWeek[];
  to_buy: ToBuyItem[];
  loans: BankLoan[];
  loan_payments: LoanPayment[];
  activity_log: ActivityLogEntry[];
}
