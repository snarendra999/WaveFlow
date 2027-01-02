import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import type {
  ActivityLogEntry,
  BankLoan,
  DailyCount,
  Expense,
  ExpenseCategory,
  LoanPayment,
  LoanType,
  Loom,
  OwedEntry,
  ToBuyItem,
  WageWeek,
  Warp,
  WeaveDatabase,
  Weaver,
} from '../types/domain';
import { buildGrandSamplePreview } from '../lib/samplePreview';
import { formatINR, getTodayIST, nowISTISO } from '../lib/format';
import { DEMO_SAMPLE_KEY, useAuth, type EnteredBy } from '../context/AuthContext';
import { apiFetchData, apiSyncRecord, isBackendConfigured } from '../lib/apiClient';
import {
  clearOfflineQueue,
  enqueueOfflineOp,
  flushOfflineQueue,
  getPendingQueueCount,
  type QueueTable,
} from '../lib/offlineQueue';

const STORAGE_KEY = 'weave_db_v1';
const DEFAULT_UNIT_ID = 'unit-ap-01';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSeedDatabase(): WeaveDatabase {
  const now = nowISTISO();
  const today = getTodayIST();

  const weavers: Weaver[] = [
    {
      id: 'w-1',
      unit_id: DEFAULT_UNIT_ID,
      name: 'Raju',
      default_rate_per_saree: 350,
      advance_given: 1500,
      is_active: true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
    },
    {
      id: 'w-2',
      unit_id: DEFAULT_UNIT_ID,
      name: 'Lakshmi',
      default_rate_per_saree: 360,
      advance_given: 1000,
      is_active: true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
    },
    {
      id: 'w-3',
      unit_id: DEFAULT_UNIT_ID,
      name: 'Srinivas',
      default_rate_per_saree: 350,
      advance_given: 2000,
      is_active: true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
    },
    {
      id: 'w-4',
      unit_id: DEFAULT_UNIT_ID,
      name: 'Padma',
      default_rate_per_saree: 360,
      advance_given: 500,
      is_active: true,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
    },
  ];

  // Seed 8 looms (never hard-coded in app logic)
  const looms: Loom[] = Array.from({ length: 8 }, (_, idx) => ({
    id: `loom-${idx + 1}`,
    unit_id: DEFAULT_UNIT_ID,
    name: `Loom ${idx + 1}`,
    default_weaver_id: weavers[idx % weavers.length].id,
    is_active: true,
    sort_order: idx + 1,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    entered_by: 'Owner',
  }));

  // Seed active warps on Loom 1 and Loom 2 for immediate clarity
  const warps: Warp[] = [
    {
      id: 'warp-1',
      unit_id: DEFAULT_UNIT_ID,
      loom_id: 'loom-1',
      start_date: today,
      end_date: null,
      sarees_already_woven: 12,
      blouse_pallu_colour: 'Gold Zari',
      body_colours: ['Red', 'Green', 'Blue', 'Yellow', 'Purple', 'Maroon'],
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
      notes: 'Seeded sample warp',
    },
    {
      id: 'warp-2',
      unit_id: DEFAULT_UNIT_ID,
      loom_id: 'loom-2',
      start_date: today,
      end_date: null,
      sarees_already_woven: 58,
      blouse_pallu_colour: 'Copper Border',
      body_colours: ['Pink', 'Teal', 'Cream'],
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
      entered_by: 'Owner',
      notes: 'Nearing finish sample',
    },
  ];

  return {
    looms,
    weavers,
    daily_counts: [],
    warps,
    owed_entries: [],
    expenses: [],
    wage_weeks: [],
    to_buy: [],
    loans: [],
    loan_payments: [],
    activity_log: [],
  };
}

export function createEmptyDatabase(): WeaveDatabase {
  return {
    looms: [],
    weavers: [],
    daily_counts: [],
    warps: [],
    owed_entries: [],
    expenses: [],
    wage_weeks: [],
    to_buy: [],
    loans: [],
    loan_payments: [],
    activity_log: [],
  };
}

function getStorageKey(unitId: string | null): string {
  return unitId ? `${STORAGE_KEY}_${unitId}` : STORAGE_KEY;
}

function normalizeDb(parsed: Partial<WeaveDatabase>): WeaveDatabase {
  return {
    looms: Array.isArray(parsed.looms) ? parsed.looms : [],
    weavers: Array.isArray(parsed.weavers) ? parsed.weavers : [],
    daily_counts: Array.isArray(parsed.daily_counts) ? parsed.daily_counts : [],
    warps: Array.isArray(parsed.warps) ? parsed.warps : [],
    owed_entries: Array.isArray(parsed.owed_entries) ? parsed.owed_entries : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    wage_weeks: Array.isArray(parsed.wage_weeks) ? parsed.wage_weeks : [],
    to_buy: Array.isArray(parsed.to_buy) ? parsed.to_buy : [],
    loans: Array.isArray(parsed.loans) ? parsed.loans : [],
    loan_payments: Array.isArray(parsed.loan_payments) ? parsed.loan_payments : [],
    activity_log: Array.isArray(parsed.activity_log) ? parsed.activity_log : [],
  };
}

function loadDatabase(unitId: string | null, allowDemoSeed: boolean): WeaveDatabase {
  try {
    const raw = localStorage.getItem(getStorageKey(unitId));
    if (raw) {
      return normalizeDb(JSON.parse(raw) as Partial<WeaveDatabase>);
    }
  } catch {
    // Fallback below
  }
  return allowDemoSeed ? createSeedDatabase() : createEmptyDatabase();
}

interface WeaveStoreContextValue {
  db: WeaveDatabase;
  saveDailyCount: (input: {
    loomId: string;
    countDate: string;
    sareesCount: number;
    weaverId: string | null;
    notes?: string;
  }) => void;
  deleteDailyCount: (id: string) => void;
  upsertWarp: (input: {
    id?: string;
    loomId: string;
    startDate: string;
    sareesAlreadyWoven: number;
    blousePalluColour: string;
    bodyColours: string[];
    notes?: string;
  }) => void;
  finishWarp: (warpId: string, endDate?: string) => void;
  saveLoom: (input: {
    id?: string;
    name: string;
    defaultWeaverId: string | null;
    notes?: string;
  }) => void;
  deleteLoom: (loomId: string) => void;
  addOwedEntry: (input: {
    entryDate: string;
    type: 'given' | 'received' | 'deduction';
    sareesCount?: number | null;
    ratePerSaree?: number | null;
    amount: number;
    notes?: string;
  }) => void;
  deleteOwedEntry: (id: string) => void;
  saveWeaver: (input: {
    id?: string;
    name: string;
    phone?: string;
    village?: string;
    joinedDate?: string;
    defaultRatePerSaree: number;
    advanceGiven: number;
    notes?: string;
  }) => void;
  setWeaverActive: (weaverId: string, isActive: boolean, leftDate?: string) => void;
  deleteWeaver: (weaverId: string) => void;
  saveWageWeek: (input: {
    weaverId: string;
    weekStart: string;
    weekEnd: string;
    sareesCount: number;
    ratePerSaree: number;
    advanceCut: number;
    isPaid: boolean;
    notes?: string;
  }) => void;
  toggleWageWeekPaid: (wageWeekId: string) => void;
  addExpense: (input: {
    expenseDate: string;
    category: ExpenseCategory;
    loomId: string | null;
    amount: number;
    description: string;
    notes?: string;
  }) => void;
  deleteExpense: (id: string) => void;
  addToBuyItem: (input: { itemName: string; notes?: string }) => void;
  markToBuyBought: (input: {
    id: string;
    amount: number;
    category: ExpenseCategory;
    loomId: string | null;
    expenseDate: string;
    notes?: string;
  }) => void;
  deleteToBuyItem: (id: string) => void;
  saveLoan: (input: {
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
    status?: 'active' | 'closed';
    notes?: string;
  }) => void;
  deleteLoan: (loanId: string) => void;
  addLoanPayment: (input: {
    loanId: string;
    paymentDate: string;
    forMonth: string;
    amount: number;
    principalPart: number;
    interestPart: number;
    notes?: string;
  }) => void;
  deleteLoanPayment: (paymentId: string) => void;
  loadSamplePreview: () => void;
  resetDemoData: () => void;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
}

const WeaveStoreContext = createContext<WeaveStoreContextValue | null>(null);

function createActivity(
  unitId: string,
  enteredBy: EnteredBy,
  enteredByName: string | null,
  action: ActivityLogEntry['action'],
  entity: ActivityLogEntry['entity'],
  entityId: string,
  summary: string,
  oldValue?: string | null,
  newValue?: string | null
): ActivityLogEntry {
  return {
    id: makeId('act'),
    unit_id: unitId,
    action,
    entity,
    entity_id: entityId,
    summary,
    old_value: oldValue ?? null,
    new_value: newValue ?? null,
    entered_by: enteredBy,
    entered_by_name: enteredByName,
    created_at: nowISTISO(),
  };
}

export function WeaveStoreProvider({ children }: { children: React.ReactNode }) {
  const { enteredBy, member, memberUsername, isDemoMode } = useAuth();
  const initialUnitId = member?.unit_id ?? null;
  const [db, setDb] = useState<WeaveDatabase>(() => {
    if (isDemoMode) {
      try {
        if (localStorage.getItem(DEMO_SAMPLE_KEY) === 'true') {
          localStorage.removeItem(DEMO_SAMPLE_KEY);
          return buildGrandSamplePreview(DEFAULT_UNIT_ID);
        }
      } catch {
        // Ignore storage errors
      }
    }
    return loadDatabase(initialUnitId, isDemoMode || !initialUnitId);
  });
  const unitIdRef = useRef<string>(initialUnitId ?? DEFAULT_UNIT_ID);
  unitIdRef.current = initialUnitId ?? DEFAULT_UNIT_ID;
  const isDemoModeRef = useRef<boolean>(isDemoMode);
  isDemoModeRef.current = isDemoMode;
  const hasMemberRef = useRef<boolean>(Boolean(member?.unit_id));
  hasMemberRef.current = Boolean(member?.unit_id);
  const storageKeyRef = useRef<string>(getStorageKey(initialUnitId));
  storageKeyRef.current = getStorageKey(initialUnitId);
  const memberUsernameRef = useRef<string | null>(memberUsername);
  memberUsernameRef.current = memberUsername;
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const prevDbRef = useRef<WeaveDatabase>(db);
  const skipNextQueueRef = useRef<boolean>(false);
  const syncingRef = useRef<boolean>(false);

  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load initial pending queue count on mount / org switch
  useEffect(() => {
    let active = true;
    const activeUnitId = unitIdRef.current;
    getPendingQueueCount(activeUnitId)
      .then((count) => {
        if (active && isMountedRef.current) setPendingSyncCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [member?.unit_id, isDemoMode]);

  const syncNow = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    if (syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    setIsSyncing(true);
    try {
      const useApi =
        isBackendConfigured() && !isDemoModeRef.current && hasMemberRef.current;
      const activeUnitId = unitIdRef.current;
      const result = await flushOfflineQueue(async (item) => {
        if (!useApi) {
          // Demo mode: mark queued item as synced once online
          return { ok: true };
        }
        if (!activeUnitId || activeUnitId === DEFAULT_UNIT_ID) {
          return { ok: false };
        }
        // Defense in depth (QA-002): never stamp another unit's queued write onto this org.
        if (item.unit_id !== activeUnitId) {
          return { ok: false };
        }
        const normalizedPayload: Record<string, unknown> = {
          ...item.payload,
          unit_id: item.unit_id,
          entered_by_name: item.payload.entered_by_name ?? memberUsernameRef.current ?? null,
        };
        const res = await apiSyncRecord({
          table: item.table,
          operation: item.operation,
          record_id: item.record_id,
          payload: normalizedPayload,
        });
        return { ok: !res.error };
      }, activeUnitId);
      if (isMountedRef.current) {
        setPendingSyncCount(result.remaining);
        if (result.synced > 0) {
          setLastSyncedAt(nowISTISO());
        }
      }
    } finally {
      syncingRef.current = false;
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, []);

  // Hydrate live organization data from Neon API when member profile is ready
  useEffect(() => {
    if (!isBackendConfigured() || isDemoMode || !member?.unit_id) {
      return;
    }

    let active = true;
    const uid = member.unit_id;
    unitIdRef.current = uid;
    storageKeyRef.current = getStorageKey(uid);

    // Load unit-scoped cache immediately (never fake demo data)
    skipNextQueueRef.current = true;
    setDb(loadDatabase(uid, false));

    async function hydrateFromApi() {
      try {
        // Flush any pending offline changes first so stale server rows don't overwrite them
        if (typeof navigator === 'undefined' || navigator.onLine) {
          await syncNow();
        }
        const remainingOffline = await getPendingQueueCount(uid);
        if (remainingOffline > 0) {
          return;
        }

        const res = await apiFetchData();
        if (!active || !isMountedRef.current || res.error || !res.data) {
          return;
        }

        const raw = res.data;
        const hydrated: WeaveDatabase = {
          looms: (raw.looms ?? []).map((r) => ({
            ...r,
            sort_order: Number(r.sort_order ?? 1),
            notes: r.notes ?? undefined,
          })) as Loom[],
          weavers: (raw.weavers ?? []).map((r) => ({
            ...r,
            phone: r.phone ?? undefined,
            village: r.village ?? undefined,
            joined_date: r.joined_date ?? undefined,
            left_date: r.left_date ?? undefined,
            default_rate_per_saree: Number(r.default_rate_per_saree ?? 0),
            advance_given: Number(r.advance_given ?? 0),
            notes: r.notes ?? undefined,
          })) as Weaver[],
          daily_counts: (raw.daily_counts ?? []).map((r) => ({
            ...r,
            sarees_count: Number(r.sarees_count ?? 0),
            notes: r.notes ?? undefined,
          })) as DailyCount[],
          warps: (raw.warps ?? []).map((r) => ({
            ...r,
            sarees_already_woven: Number(r.sarees_already_woven ?? 0),
            body_colours: Array.isArray(r.body_colours) ? r.body_colours : [],
            notes: r.notes ?? undefined,
          })) as Warp[],
          owed_entries: (raw.owed_entries ?? []).map((r) => ({
            ...r,
            sarees_count: r.sarees_count != null ? Number(r.sarees_count) : null,
            rate_per_saree: r.rate_per_saree != null ? Number(r.rate_per_saree) : null,
            amount: Number(r.amount ?? 0),
            notes: r.notes ?? undefined,
          })) as OwedEntry[],
          wage_weeks: (raw.wage_weeks ?? []).map((r) => ({
            ...r,
            sarees_count: Number(r.sarees_count ?? 0),
            rate_per_saree: Number(r.rate_per_saree ?? 0),
            earned: Number(r.earned ?? 0),
            advance_cut: Number(r.advance_cut ?? 0),
            to_pay: Number(r.to_pay ?? 0),
            notes: r.notes ?? undefined,
          })) as WageWeek[],
          expenses: (raw.expenses ?? []).map((r) => ({
            ...r,
            amount: Number(r.amount ?? 0),
            notes: r.notes ?? undefined,
          })) as Expense[],
          to_buy: (raw.to_buy ?? []).map((r) => ({
            ...r,
            notes: r.notes ?? undefined,
          })) as ToBuyItem[],
          loans: (raw.loans ?? []).map((r) => ({
            ...r,
            principal_amount: Number(r.principal_amount ?? 0),
            interest_rate_pct: Number(r.interest_rate_pct ?? 0),
            monthly_emi: Number(r.monthly_emi ?? 0),
            emi_due_day: Number(r.emi_due_day ?? 5),
            tenure_months: Number(r.tenure_months ?? 36),
            notes: r.notes ?? undefined,
          })) as BankLoan[],
          loan_payments: (raw.loan_payments ?? []).map((r) => ({
            ...r,
            amount: Number(r.amount ?? 0),
            principal_part: Number(r.principal_part ?? 0),
            interest_part: Number(r.interest_part ?? 0),
            notes: r.notes ?? undefined,
          })) as LoanPayment[],
          activity_log: (raw.activity_log ?? []) as ActivityLogEntry[],
        };

        skipNextQueueRef.current = true;
        setDb(hydrated);
      } catch {
        // Keep cached localStorage data if offline or unreachable
      }
    }

    void hydrateFromApi();
    return () => {
      active = false;
    };
  }, [member?.unit_id, syncNow]);

  // Track connectivity & auto-flush queue on reconnect
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyRef.current, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors
    }

    if (skipNextQueueRef.current) {
      skipNextQueueRef.current = false;
      prevDbRef.current = db;
      return;
    }

    const prev = prevDbRef.current;
    prevDbRef.current = db;

    const tables: QueueTable[] = [
      'looms',
      'weavers',
      'loans',
      'daily_counts',
      'warps',
      'owed_entries',
      'wage_weeks',
      'expenses',
      'to_buy',
      'loan_payments',
      'activity_log',
    ];

    const ops: Array<{
      table: QueueTable;
      operation: 'upsert' | 'insert' | 'delete';
      record_id: string;
      payload: Record<string, unknown>;
    }> = [];

    for (const table of tables) {
      if (prev[table] === db[table]) continue;
      const prevMap = new Map<string, Record<string, unknown>>();
      for (const row of prev[table] as unknown as Record<string, unknown>[]) {
        if (typeof row.id === 'string') prevMap.set(row.id, row);
      }
      for (const row of db[table] as unknown as Record<string, unknown>[]) {
        const id = String(row.id ?? '');
        const oldRow = prevMap.get(id);
        if (!oldRow) {
          ops.push({
            table,
            operation: table === 'activity_log' ? 'insert' : 'upsert',
            record_id: id,
            payload: row,
          });
        } else if (oldRow.updated_at !== row.updated_at) {
          ops.push({
            table,
            operation: row.deleted_at && !oldRow.deleted_at ? 'delete' : 'upsert',
            record_id: id,
            payload: row,
          });
        }
      }
    }

    if (ops.length === 0) return;

    void (async () => {
      const activeUnitId = unitIdRef.current;
      for (const op of ops) {
        await enqueueOfflineOp({
          ...op,
          unit_id: activeUnitId,
          entered_by: enteredBy,
        });
      }
      const count = await getPendingQueueCount(activeUnitId);
      if (isMountedRef.current) {
        setPendingSyncCount(count);
      }
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        await syncNow();
      }
    })();
  }, [db, enteredBy, syncNow]);

  const saveDailyCount = useCallback(
    (input: {
      loomId: string;
      countDate: string;
      sareesCount: number;
      weaverId: string | null;
      notes?: string;
    }) => {
      const now = nowISTISO();
      setDb((prev) => {
        const existingIdx = prev.daily_counts.findIndex(
          (d) =>
            !d.deleted_at &&
            d.loom_id === input.loomId &&
            d.count_date === input.countDate
        );

        const loomName =
          prev.looms.find((l) => l.id === input.loomId)?.name ?? input.loomId;

        if (existingIdx >= 0) {
          const existing = prev.daily_counts[existingIdx];
          const nextNotes = input.notes ?? existing.notes;
          // Skip no-op updates so repeated taps do not spam activity_log or sync queue
          if (
            existing.sarees_count === input.sareesCount &&
            (existing.weaver_id ?? null) === (input.weaverId ?? null) &&
            (existing.notes ?? '') === (nextNotes ?? '')
          ) {
            return prev;
          }
          const updated: DailyCount = {
            ...existing,
            sarees_count: input.sareesCount,
            weaver_id: input.weaverId,
            notes: nextNotes,
            updated_at: now,
            entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
          };
          const nextCounts = [...prev.daily_counts];
          nextCounts[existingIdx] = updated;

          const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
            'update',
            'daily_count',
            updated.id,
            `${loomName} (${input.countDate})`,
            String(existing.sarees_count),
            String(input.sareesCount)
          );
          return {
            ...prev,
            daily_counts: nextCounts,
            activity_log: [log, ...prev.activity_log],
          };
        }

        const created: DailyCount = {
          id: makeId('dc'),
          unit_id: unitIdRef.current,
          loom_id: input.loomId,
          weaver_id: input.weaverId,
          count_date: input.countDate,
          sarees_count: input.sareesCount,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'daily_count',
          created.id,
          `${loomName} (${input.countDate})`,
          null,
          String(input.sareesCount)
        );
        return {
          ...prev,
          daily_counts: [created, ...prev.daily_counts],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteDailyCount = useCallback(
    (id: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.daily_counts.find((d) => d.id === id);
        if (!target || target.deleted_at) return prev;
        const loomName =
          prev.looms.find((l) => l.id === target.loom_id)?.name ?? target.loom_id;
        const nextCounts = prev.daily_counts.map((d) =>
          d.id === id ? { ...d, deleted_at: now, updated_at: now } : d
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'daily_count',
          id,
          `${loomName} (${target.count_date})`,
          String(target.sarees_count),
          'deleted'
        );
        return {
          ...prev,
          daily_counts: nextCounts,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const upsertWarp = useCallback(
    (input: {
      id?: string;
      loomId: string;
      startDate: string;
      sareesAlreadyWoven: number;
      blousePalluColour: string;
      bodyColours: string[];
      notes?: string;
    }) => {
      const now = nowISTISO();
      const cleanBody = input.bodyColours.map((c) => c.trim()).filter(Boolean).slice(0, 6);
      setDb((prev) => {
        const loomName =
          prev.looms.find((l) => l.id === input.loomId)?.name ?? input.loomId;

        if (input.id) {
          const existing = prev.warps.find((w) => w.id === input.id);
          if (!existing) return prev;
          const nextWarps = prev.warps.map((w) =>
            w.id === input.id
              ? {
                  ...w,
                  start_date: input.startDate,
                  sarees_already_woven: input.sareesAlreadyWoven,
                  blouse_pallu_colour: input.blousePalluColour.trim(),
                  body_colours: cleanBody,
                  notes: input.notes,
                  updated_at: now,
                  entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
                }
              : w
          );
          const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
            'update',
            'warp',
            input.id,
            `${loomName} warp`,
            existing.blouse_pallu_colour,
            input.blousePalluColour.trim()
          );
          return {
            ...prev,
            warps: nextWarps,
            activity_log: [log, ...prev.activity_log],
          };
        }

        // Mark any previous active warp on this loom as finished before starting new one
        const closedOldWarps = prev.warps.map((w) =>
          w.loom_id === input.loomId && w.status === 'active' && !w.deleted_at
            ? { ...w, status: 'finished' as const, end_date: input.startDate, updated_at: now }
            : w
        );

        const created: Warp = {
          id: makeId('warp'),
          unit_id: unitIdRef.current,
          loom_id: input.loomId,
          start_date: input.startDate,
          end_date: null,
          sarees_already_woven: input.sareesAlreadyWoven,
          blouse_pallu_colour: input.blousePalluColour.trim(),
          body_colours: cleanBody,
          status: 'active',
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'warp',
          created.id,
          `${loomName} warp`,
          null,
          `${input.blousePalluColour.trim()} (${cleanBody.length})`
        );
        return {
          ...prev,
          warps: [created, ...closedOldWarps],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const finishWarp = useCallback(
    (warpId: string, endDate: string = getTodayIST()) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.warps.find((w) => w.id === warpId);
        if (!target || target.status === 'finished') return prev;
        const loomName =
          prev.looms.find((l) => l.id === target.loom_id)?.name ?? target.loom_id;
        const nextWarps = prev.warps.map((w) =>
          w.id === warpId
            ? { ...w, status: 'finished' as const, end_date: endDate, updated_at: now }
            : w
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'finish',
          'warp',
          warpId,
          `${loomName} warp`,
          'active',
          `finished (${endDate})`
        );
        return {
          ...prev,
          warps: nextWarps,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const saveLoom = useCallback(
    (input: {
      id?: string;
      name: string;
      defaultWeaverId: string | null;
      notes?: string;
    }) => {
      const now = nowISTISO();
      setDb((prev) => {
        if (input.id) {
          const existing = prev.looms.find((l) => l.id === input.id);
          if (!existing) return prev;
          const nextLooms = prev.looms.map((l) =>
            l.id === input.id
              ? {
                  ...l,
                  name: input.name.trim(),
                  default_weaver_id: input.defaultWeaverId,
                  notes: input.notes,
                  updated_at: now,
                  entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
                }
              : l
          );
          const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
            'update',
            'loom',
            input.id,
            input.name.trim(),
            existing.name,
            input.name.trim()
          );
          return {
            ...prev,
            looms: nextLooms,
            activity_log: [log, ...prev.activity_log],
          };
        }

        const maxSort = prev.looms.reduce((m, l) => Math.max(m, l.sort_order), 0);
        const created: Loom = {
          id: makeId('loom'),
          unit_id: unitIdRef.current,
          name: input.name.trim(),
          default_weaver_id: input.defaultWeaverId,
          is_active: true,
          sort_order: maxSort + 1,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'loom',
          created.id,
          created.name,
          null,
          created.name
        );
        return {
          ...prev,
          looms: [...prev.looms, created],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteLoom = useCallback(
    (loomId: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.looms.find((l) => l.id === loomId);
        if (!target || target.deleted_at) return prev;
        const nextLooms = prev.looms.map((l) =>
          l.id === loomId ? { ...l, deleted_at: now, is_active: false, updated_at: now } : l
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'loom',
          loomId,
          target.name,
          target.name,
          'deleted'
        );
        return {
          ...prev,
          looms: nextLooms,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const addOwedEntry = useCallback(
    (input: {
      entryDate: string;
      type: 'given' | 'received' | 'deduction';
      sareesCount?: number | null;
      ratePerSaree?: number | null;
      amount: number;
      notes?: string;
    }) => {
      const now = nowISTISO();
      const computedAmount =
        input.type === 'given' && input.sareesCount != null && input.ratePerSaree != null
          ? input.sareesCount * input.ratePerSaree
          : input.amount;

      setDb((prev) => {
        const created: OwedEntry = {
          id: makeId('owed'),
          unit_id: unitIdRef.current,
          entry_date: input.entryDate,
          type: input.type,
          sarees_count:
            input.type === 'given' || input.type === 'received'
              ? (input.sareesCount ?? null)
              : null,
          rate_per_saree: input.type === 'given' ? (input.ratePerSaree ?? null) : null,
          amount: computedAmount,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };

        const summary =
          input.type === 'given'
            ? `Given ${created.sarees_count ?? 0} @ ${formatINR(created.rate_per_saree ?? 0)}`
            : input.type === 'received'
              ? created.sarees_count != null && created.sarees_count > 0
                ? `Received ${formatINR(computedAmount)} (${created.sarees_count} sarees)`
                : `Received ${formatINR(computedAmount)}`
              : `Deduction ${formatINR(computedAmount)}`;

        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'owed_entry',
          created.id,
          summary,
          null,
          formatINR(computedAmount)
        );
        return {
          ...prev,
          owed_entries: [created, ...prev.owed_entries],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteOwedEntry = useCallback(
    (id: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.owed_entries.find((e) => e.id === id);
        if (!target || target.deleted_at) return prev;
        const nextEntries = prev.owed_entries.map((e) =>
          e.id === id ? { ...e, deleted_at: now, updated_at: now } : e
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'owed_entry',
          id,
          `${target.type} (${target.entry_date})`,
          formatINR(target.amount),
          'deleted'
        );
        return {
          ...prev,
          owed_entries: nextEntries,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const saveWeaver = useCallback(
    (input: {
      id?: string;
      name: string;
      phone?: string;
      village?: string;
      joinedDate?: string;
      defaultRatePerSaree: number;
      advanceGiven: number;
      notes?: string;
    }) => {
      const now = nowISTISO();
      setDb((prev) => {
        if (input.id) {
          const existing = prev.weavers.find((w) => w.id === input.id);
          if (!existing) return prev;
          const nextWeavers = prev.weavers.map((w) =>
            w.id === input.id
              ? {
                  ...w,
                  name: input.name.trim(),
                  phone: input.phone?.trim() || null,
                  village: input.village?.trim() || null,
                  joined_date: input.joinedDate || existing.joined_date || null,
                  default_rate_per_saree: Math.max(0, input.defaultRatePerSaree),
                  advance_given: Math.max(0, input.advanceGiven),
                  notes: input.notes,
                  updated_at: now,
                  entered_by: enteredBy,
                  entered_by_name: memberUsernameRef.current,
                }
              : w
          );
          const log = createActivity(
            unitIdRef.current,
            enteredBy,
            memberUsernameRef.current,
            'update',
            'weaver',
            input.id,
            `Weaver ${input.name.trim()}`,
            `${existing.name} (${formatINR(existing.default_rate_per_saree)})`,
            `${input.name.trim()} (${formatINR(input.defaultRatePerSaree)})`
          );
          return {
            ...prev,
            weavers: nextWeavers,
            activity_log: [log, ...prev.activity_log],
          };
        }

        const created: Weaver = {
          id: makeId('w'),
          unit_id: unitIdRef.current,
          name: input.name.trim(),
          phone: input.phone?.trim() || null,
          village: input.village?.trim() || null,
          joined_date: input.joinedDate || getTodayIST(),
          left_date: null,
          default_rate_per_saree: Math.max(0, input.defaultRatePerSaree),
          advance_given: Math.max(0, input.advanceGiven),
          is_active: true,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'weaver',
          created.id,
          `Weaver ${created.name}`,
          null,
          `${formatINR(created.default_rate_per_saree)}/saree`
        );
        return {
          ...prev,
          weavers: [...prev.weavers, created],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const setWeaverActive = useCallback(
    (weaverId: string, isActive: boolean, leftDate: string = getTodayIST()) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.weavers.find((w) => w.id === weaverId);
        if (!target || target.deleted_at) return prev;
        const nextWeavers = prev.weavers.map((w) =>
          w.id === weaverId
            ? {
                ...w,
                is_active: isActive,
                left_date: isActive ? null : leftDate,
                // QA-010: preserve original joined_date when re-hiring a weaver.
                joined_date: w.joined_date ?? (isActive ? getTodayIST() : null),
                updated_at: now,
                entered_by: enteredBy,
                entered_by_name: memberUsernameRef.current,
              }
            : w
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'update',
          'weaver',
          weaverId,
          `Weaver ${target.name}`,
          target.is_active ? 'active' : 'former',
          isActive ? 're-hired (active)' : `left (${leftDate})`
        );
        return {
          ...prev,
          weavers: nextWeavers,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteWeaver = useCallback(
    (weaverId: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.weavers.find((w) => w.id === weaverId);
        if (!target || target.deleted_at) return prev;
        const nextWeavers = prev.weavers.map((w) =>
          w.id === weaverId
            ? { ...w, deleted_at: now, is_active: false, updated_at: now }
            : w
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'weaver',
          weaverId,
          `Weaver ${target.name}`,
          target.name,
          'deleted'
        );
        return {
          ...prev,
          weavers: nextWeavers,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const saveWageWeek = useCallback(
    (input: {
      weaverId: string;
      weekStart: string;
      weekEnd: string;
      sareesCount: number;
      ratePerSaree: number;
      advanceCut: number;
      isPaid: boolean;
      notes?: string;
    }) => {
      const now = nowISTISO();
      const safeSarees = Math.max(0, input.sareesCount);
      const safeRate = Math.max(0, input.ratePerSaree);
      const safeCut = Math.max(0, input.advanceCut);
      const earned = safeSarees * safeRate;
      const toPay = earned - safeCut;

      setDb((prev) => {
        const weaverName =
          prev.weavers.find((w) => w.id === input.weaverId)?.name ?? input.weaverId;
        const existingIdx = prev.wage_weeks.findIndex(
          (ww) =>
            !ww.deleted_at &&
            ww.weaver_id === input.weaverId &&
            ww.week_start === input.weekStart &&
            ww.week_end === input.weekEnd
        );

        if (existingIdx >= 0) {
          const existing = prev.wage_weeks[existingIdx];
          const updated: WageWeek = {
            ...existing,
            sarees_count: safeSarees,
            rate_per_saree: safeRate,
            earned,
            advance_cut: safeCut,
            to_pay: toPay,
            is_paid: input.isPaid,
            notes: input.notes ?? existing.notes,
            updated_at: now,
            entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
          };
          const nextWeeks = [...prev.wage_weeks];
          nextWeeks[existingIdx] = updated;
          const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
            'update',
            'wage_week',
            updated.id,
            `Wages ${weaverName} (${input.weekStart} to ${input.weekEnd})`,
            formatINR(existing.to_pay),
            `${formatINR(toPay)}${input.isPaid ? ' [Paid]' : ''}`
          );
          return {
            ...prev,
            wage_weeks: nextWeeks,
            activity_log: [log, ...prev.activity_log],
          };
        }

        const created: WageWeek = {
          id: makeId('wage'),
          unit_id: unitIdRef.current,
          weaver_id: input.weaverId,
          week_start: input.weekStart,
          week_end: input.weekEnd,
          sarees_count: safeSarees,
          rate_per_saree: safeRate,
          earned,
          advance_cut: safeCut,
          to_pay: toPay,
          is_paid: input.isPaid,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'wage_week',
          created.id,
          `Wages ${weaverName} (${input.weekStart} to ${input.weekEnd})`,
          null,
          `${formatINR(toPay)}${input.isPaid ? ' [Paid]' : ''}`
        );
        return {
          ...prev,
          wage_weeks: [created, ...prev.wage_weeks],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const toggleWageWeekPaid = useCallback(
    (wageWeekId: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.wage_weeks.find((ww) => ww.id === wageWeekId);
        if (!target || target.deleted_at) return prev;
        const nextPaid = !target.is_paid;
        const weaverName =
          prev.weavers.find((w) => w.id === target.weaver_id)?.name ?? target.weaver_id;
        const nextWeeks = prev.wage_weeks.map((ww) =>
          ww.id === wageWeekId
            ? {
                ...ww,
                is_paid: nextPaid,
                updated_at: now,
                entered_by: enteredBy,
                entered_by_name: memberUsernameRef.current,
              }
            : ww
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'update',
          'wage_week',
          wageWeekId,
          `Wages ${weaverName} (${target.week_end})`,
          target.is_paid ? 'Paid' : 'Unpaid',
          nextPaid ? 'Paid' : 'Unpaid'
        );
        return {
          ...prev,
          wage_weeks: nextWeeks,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const addExpense = useCallback(
    (input: {
      expenseDate: string;
      category: ExpenseCategory;
      loomId: string | null;
      amount: number;
      description: string;
      notes?: string;
    }) => {
      const now = nowISTISO();
      const safeAmount = Math.max(0, input.amount);
      setDb((prev) => {
        const loomLabel = input.loomId
          ? (prev.looms.find((l) => l.id === input.loomId)?.name ?? input.loomId)
          : 'All looms';
        const created: Expense = {
          id: makeId('exp'),
          unit_id: unitIdRef.current,
          expense_date: input.expenseDate,
          category: input.category,
          loom_id: input.loomId,
          amount: safeAmount,
          description: input.description.trim() || input.category,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'expense',
          created.id,
          `${created.description} (${loomLabel})`,
          null,
          formatINR(safeAmount)
        );
        return {
          ...prev,
          expenses: [created, ...prev.expenses],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.expenses.find((ex) => ex.id === id);
        if (!target || target.deleted_at) return prev;
        const nextExpenses = prev.expenses.map((ex) =>
          ex.id === id ? { ...ex, deleted_at: now, updated_at: now } : ex
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'expense',
          id,
          `${target.description} (${target.expense_date})`,
          formatINR(target.amount),
          'deleted'
        );
        return {
          ...prev,
          expenses: nextExpenses,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const addToBuyItem = useCallback(
    (input: { itemName: string; notes?: string }) => {
      const now = nowISTISO();
      setDb((prev) => {
        const created: ToBuyItem = {
          id: makeId('buy'),
          unit_id: unitIdRef.current,
          item_name: input.itemName.trim(),
          is_bought: false,
          expense_id: null,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'to_buy',
          created.id,
          `To Buy: ${created.item_name}`,
          null,
          created.item_name
        );
        return {
          ...prev,
          to_buy: [created, ...prev.to_buy],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const markToBuyBought = useCallback(
    (input: {
      id: string;
      amount: number;
      category: ExpenseCategory;
      loomId: string | null;
      expenseDate: string;
      notes?: string;
    }) => {
      const now = nowISTISO();
      const safeAmount = Math.max(0, input.amount);
      setDb((prev) => {
        const target = prev.to_buy.find((tb) => tb.id === input.id);
        if (!target || target.deleted_at || target.is_bought) return prev;

        const loomLabel = input.loomId
          ? (prev.looms.find((l) => l.id === input.loomId)?.name ?? input.loomId)
          : 'All looms';

        const createdExpense: Expense = {
          id: makeId('exp'),
          unit_id: unitIdRef.current,
          expense_date: input.expenseDate,
          category: input.category,
          loom_id: input.loomId,
          amount: safeAmount,
          description: target.item_name,
          notes: input.notes ?? target.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };

        const nextToBuy = prev.to_buy.map((tb) =>
          tb.id === input.id
            ? {
                ...tb,
                is_bought: true,
                expense_id: createdExpense.id,
                updated_at: now,
                entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
              }
            : tb
        );

        const buyLog = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'update',
          'to_buy',
          target.id,
          `Bought: ${target.item_name}`,
          'pending',
          `bought (${formatINR(safeAmount)})`
        );
        const expLog = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'expense',
          createdExpense.id,
          `${createdExpense.description} (${loomLabel})`,
          null,
          formatINR(safeAmount)
        );
        return {
          ...prev,
          to_buy: nextToBuy,
          expenses: [createdExpense, ...prev.expenses],
          activity_log: [buyLog, expLog, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteToBuyItem = useCallback(
    (id: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const target = prev.to_buy.find((tb) => tb.id === id);
        if (!target || target.deleted_at) return prev;
        const nextToBuy = prev.to_buy.map((tb) =>
          tb.id === id ? { ...tb, deleted_at: now, updated_at: now } : tb
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'to_buy',
          id,
          `To Buy: ${target.item_name}`,
          target.item_name,
          'deleted'
        );
        return {
          ...prev,
          to_buy: nextToBuy,
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const saveLoan = useCallback(
    (input: {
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
      status?: 'active' | 'closed';
      notes?: string;
    }) => {
      const now = nowISTISO();
      const safePrincipal = Math.max(0, input.principalAmount);
      const safeEmi = Math.max(0, input.monthlyEmi);
      const safeRate = Math.max(0, input.interestRatePct);
      const safeDueDay = Math.min(31, Math.max(1, Math.round(input.emiDueDay || 5)));
      const safeTenure = Math.max(1, Math.round(input.tenureMonths || 36));
      setDb((prev) => {
        const list = prev.loans ?? [];
        if (input.id) {
          const existing = list.find((l) => l.id === input.id);
          if (!existing) return prev;
          const nextLoans = list.map((l) =>
            l.id === input.id
              ? {
                  ...l,
                  lender_name: input.lenderName.trim(),
                  loan_type: input.loanType,
                  loom_id: input.loomId,
                  principal_amount: safePrincipal,
                  interest_rate_pct: safeRate,
                  monthly_emi: safeEmi,
                  emi_due_day: safeDueDay,
                  start_date: input.startDate,
                  tenure_months: safeTenure,
                  status: input.status ?? l.status,
                  notes: input.notes,
                  updated_at: now,
                  entered_by: enteredBy,
                  entered_by_name: memberUsernameRef.current,
                }
              : l
          );
          const log = createActivity(
            unitIdRef.current,
            enteredBy,
            memberUsernameRef.current,
            'update',
            'loan',
            input.id,
            `Loan ${input.lenderName.trim()}`,
            formatINR(existing.monthly_emi),
            `${formatINR(safeEmi)}/mo`
          );
          return { ...prev, loans: nextLoans, activity_log: [log, ...prev.activity_log] };
        }

        const created: BankLoan = {
          id: makeId('loan'),
          unit_id: unitIdRef.current,
          lender_name: input.lenderName.trim(),
          loan_type: input.loanType,
          loom_id: input.loomId,
          principal_amount: safePrincipal,
          interest_rate_pct: safeRate,
          monthly_emi: safeEmi,
          emi_due_day: safeDueDay,
          start_date: input.startDate,
          tenure_months: safeTenure,
          status: input.status ?? 'active',
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'loan',
          created.id,
          `Loan ${created.lender_name}`,
          null,
          `${formatINR(safePrincipal)} (${formatINR(safeEmi)}/mo)`
        );
        return { ...prev, loans: [created, ...list], activity_log: [log, ...prev.activity_log] };
      });
    },
    [enteredBy]
  );

  const deleteLoan = useCallback(
    (loanId: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const list = prev.loans ?? [];
        const target = list.find((l) => l.id === loanId);
        if (!target || target.deleted_at) return prev;
        const nextLoans = list.map((l) =>
          l.id === loanId ? { ...l, deleted_at: now, updated_at: now } : l
        );
        // QA-004: atomically soft-delete child EMI payments so they cannot orphan inside dashboard totals.
        const childLogs: ActivityLogEntry[] = [];
        const nextPayments = (prev.loan_payments ?? []).map((lp) => {
          if (lp.loan_id === loanId && !lp.deleted_at) {
            childLogs.push(
              createActivity(
                unitIdRef.current,
                enteredBy,
                memberUsernameRef.current,
                'delete',
                'loan_payment',
                lp.id,
                `EMI ${target.lender_name} (${lp.for_month})`,
                formatINR(lp.amount),
                'deleted (loan deleted)'
              )
            );
            return { ...lp, deleted_at: now, updated_at: now };
          }
          return lp;
        });
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'loan',
          loanId,
          `Loan ${target.lender_name}`,
          formatINR(target.principal_amount),
          childLogs.length > 0 ? `deleted (+${childLogs.length} EMI)` : 'deleted'
        );
        return {
          ...prev,
          loans: nextLoans,
          loan_payments: nextPayments,
          activity_log: [log, ...childLogs, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const addLoanPayment = useCallback(
    (input: {
      loanId: string;
      paymentDate: string;
      forMonth: string;
      amount: number;
      principalPart: number;
      interestPart: number;
      notes?: string;
    }) => {
      const now = nowISTISO();
      const safeAmount = Math.max(0, input.amount);
      const safePrincipal = Math.max(0, Math.min(safeAmount, input.principalPart));
      const safeInterest = Math.max(0, Math.min(safeAmount, input.interestPart));
      setDb((prev) => {
        const loan = (prev.loans ?? []).find((l) => l.id === input.loanId);
        const loanLabel = loan?.lender_name ?? input.loanId;
        const created: LoanPayment = {
          id: makeId('lpay'),
          unit_id: unitIdRef.current,
          loan_id: input.loanId,
          payment_date: input.paymentDate,
          for_month: input.forMonth,
          amount: safeAmount,
          principal_part: safePrincipal,
          interest_part: safeInterest,
          notes: input.notes,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          entered_by: enteredBy,
          entered_by_name: memberUsernameRef.current,
        };
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'create',
          'loan_payment',
          created.id,
          `EMI ${loanLabel} (${input.forMonth})`,
          null,
          formatINR(safeAmount)
        );
        return {
          ...prev,
          loan_payments: [created, ...(prev.loan_payments ?? [])],
          activity_log: [log, ...prev.activity_log],
        };
      });
    },
    [enteredBy]
  );

  const deleteLoanPayment = useCallback(
    (paymentId: string) => {
      const now = nowISTISO();
      setDb((prev) => {
        const list = prev.loan_payments ?? [];
        const target = list.find((lp) => lp.id === paymentId);
        if (!target || target.deleted_at) return prev;
        const nextList = list.map((lp) =>
          lp.id === paymentId ? { ...lp, deleted_at: now, updated_at: now } : lp
        );
        const log = createActivity(
          unitIdRef.current,
          enteredBy,
          memberUsernameRef.current,
          'delete',
          'loan_payment',
          paymentId,
          `EMI (${target.for_month})`,
          formatINR(target.amount),
          'deleted'
        );
        return { ...prev, loan_payments: nextList, activity_log: [log, ...prev.activity_log] };
      });
    },
    [enteredBy]
  );

  const loadSamplePreview = useCallback(() => {
    skipNextQueueRef.current = true;
    setDb(buildGrandSamplePreview(unitIdRef.current));
  }, []);

  const resetDemoData = useCallback(() => {
    skipNextQueueRef.current = true;
    setDb(createSeedDatabase());
    void clearOfflineQueue(unitIdRef.current).then(() => setPendingSyncCount(0));
  }, []);

  return (
    <WeaveStoreContext.Provider
      value={{
        db,
        saveDailyCount,
        deleteDailyCount,
        upsertWarp,
        finishWarp,
        saveLoom,
        deleteLoom,
        addOwedEntry,
        deleteOwedEntry,
        saveWeaver,
        setWeaverActive,
        deleteWeaver,
        saveWageWeek,
        toggleWageWeekPaid,
        addExpense,
        deleteExpense,
        addToBuyItem,
        markToBuyBought,
        deleteToBuyItem,
        saveLoan,
        deleteLoan,
        addLoanPayment,
        deleteLoanPayment,
        loadSamplePreview,
        resetDemoData,
        isOnline,
        isSyncing,
        pendingSyncCount,
        lastSyncedAt,
        syncNow,
      }}
    >
      {children}
    </WeaveStoreContext.Provider>
  );
}

export function useWeaveStore(): WeaveStoreContextValue {
  const ctx = useContext(WeaveStoreContext);
  if (!ctx) {
    throw new Error('useWeaveStore must be used within WeaveStoreProvider');
  }
  return ctx;
}
