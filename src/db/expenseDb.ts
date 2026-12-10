import type { CurrencyCode, Expense, RecurringTemplate, ThemeMode, TripConfig } from '../types/expense';
import {
  DEFAULT_CURRENCY_CODE,
  getSeedExpenses,
  inferCategoryFromSource,
  isExpenseCategory,
  isSupportedCurrencyCode,
  normalizeExpenseNote,
  normalizeExpenseSource,
  sanitizeExpenseTripFields,
  sanitizeTripConfig,
  sortExpensesDescending,
} from '../utils/expenseLogic';

const DB_NAME = 'pocket-ledger-db';
const DB_VERSION = 3;
const EXPENSE_STORE = 'expenses';
const META_STORE = 'meta';
const TEMPLATE_STORE = 'templates';
const SEEDED_KEY = 'initial-seeded-v2';
const CURRENCY_META_KEY = 'selected-currency-v1';
const BUDGET_META_KEY = 'monthly-budget-cents-v1';
const THEME_META_KEY = 'theme-mode-v1';
const TRIP_META_KEY = 'trip-config-v1';

const LS_EXPENSES_KEY = 'pocket_ledger_expenses_v2';
const LS_SEEDED_KEY = 'pocket_ledger_seeded_v2';
const LS_CURRENCY_KEY = 'pocket_ledger_currency_v1';
const LS_BUDGET_KEY = 'pocket_ledger_budget_cents_v1';
const LS_THEME_KEY = 'pocket_ledger_theme_v1';
const LS_TEMPLATES_KEY = 'pocket_ledger_templates_v1';
const LS_TRIP_KEY = 'pocket_ledger_trip_v1';

export type StorageBackend = 'indexeddb' | 'localstorage';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function normalizeLoadedExpenses(items: unknown[]): Expense[] {
  const normalized: Expense[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<Expense>;
    if (
      typeof item.id !== 'string' ||
      typeof item.amountCents !== 'number' ||
      typeof item.date !== 'string'
    ) {
      continue;
    }
    const source = normalizeExpenseSource(typeof item.source === 'string' ? item.source : '');
    const category = isExpenseCategory(item.category)
      ? item.category
      : inferCategoryFromSource(source);
    const note =
      typeof item.note === 'string' ? normalizeExpenseNote(item.note) || undefined : undefined;

    normalized.push({
      id: item.id,
      amountCents: item.amountCents,
      source,
      date: item.date,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : 0,
      category,
      note,
      ...sanitizeExpenseTripFields(item),
    });
  }
  return sortExpensesDescending(normalized);
}

function normalizeLoadedTemplates(items: unknown[]): RecurringTemplate[] {
  const normalized: RecurringTemplate[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const tpl = raw as Partial<RecurringTemplate>;
    if (
      typeof tpl.id !== 'string' ||
      typeof tpl.amountCents !== 'number' ||
      typeof tpl.source !== 'string'
    ) {
      continue;
    }
    const source = normalizeExpenseSource(tpl.source);
    if (!source) continue;
    normalized.push({
      id: tpl.id,
      amountCents: Math.round(tpl.amountCents),
      source,
      category: isExpenseCategory(tpl.category) ? tpl.category : inferCategoryFromSource(source),
      note: typeof tpl.note === 'string' ? normalizeExpenseNote(tpl.note) || undefined : undefined,
      dayOfMonth:
        typeof tpl.dayOfMonth === 'number'
          ? Math.max(1, Math.min(28, Math.round(tpl.dayOfMonth)))
          : undefined,
      autoLog: Boolean(tpl.autoLog),
      lastAppliedMonth:
        typeof tpl.lastAppliedMonth === 'string' ? tpl.lastAppliedMonth : undefined,
      createdAt: typeof tpl.createdAt === 'number' ? tpl.createdAt : 0,
    });
  }
  return normalized.sort((a, b) => b.createdAt - a.createdAt);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(EXPENSE_STORE)) {
        const store = db.createObjectStore(EXPENSE_STORE, { keyPath: 'id' });
        store.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(TEMPLATE_STORE)) {
        db.createObjectStore(TEMPLATE_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local database.'));
  });
}

function readLocalStorageExpenses(): Expense[] {
  try {
    const raw = localStorage.getItem(LS_EXPENSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeLoadedExpenses(parsed) : [];
  } catch {
    return [];
  }
}

function writeLocalStorageExpenses(expenses: Expense[]): void {
  try {
    localStorage.setItem(LS_EXPENSES_KEY, JSON.stringify(expenses));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

function readLocalStorageTemplates(): RecurringTemplate[] {
  try {
    const raw = localStorage.getItem(LS_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeLoadedTemplates(parsed) : [];
  } catch {
    return [];
  }
}

function writeLocalStorageTemplates(templates: RecurringTemplate[]): void {
  try {
    localStorage.setItem(LS_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Ignore quota errors
  }
}

export async function loadInitialExpenses(
  now: Date = new Date(),
): Promise<{ expenses: Expense[]; backend: StorageBackend }> {
  if (!isIndexedDbAvailable()) {
    const alreadySeeded = localStorage.getItem(LS_SEEDED_KEY) === 'true';
    if (!alreadySeeded) {
      const seeded = getSeedExpenses(now);
      writeLocalStorageExpenses(seeded);
      localStorage.setItem(LS_SEEDED_KEY, 'true');
      return { expenses: seeded, backend: 'localstorage' };
    }
    return { expenses: readLocalStorageExpenses(), backend: 'localstorage' };
  }

  try {
    const db = await openDatabase();

    const [expenses, seededMeta] = await Promise.all([
      new Promise<Expense[]>((resolve, reject) => {
        const tx = db.transaction(EXPENSE_STORE, 'readonly');
        const req = tx.objectStore(EXPENSE_STORE).getAll();
        req.onsuccess = () => resolve(normalizeLoadedExpenses(req.result as unknown[]));
        req.onerror = () => reject(req.error);
      }),
      new Promise<{ key: string; value: boolean } | undefined>((resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readonly');
        const req = tx.objectStore(META_STORE).get(SEEDED_KEY);
        req.onsuccess = () => resolve(req.result as { key: string; value: boolean } | undefined);
        req.onerror = () => reject(req.error);
      }),
    ]);

    const onlyLegacySeedWithoutSource =
      !seededMeta?.value &&
      expenses.length > 0 &&
      expenses.every((e) => e.id.startsWith('seed-') && e.source === '');

    if ((!seededMeta?.value && expenses.length === 0) || onlyLegacySeedWithoutSource) {
      const seeded = getSeedExpenses(now);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([EXPENSE_STORE, META_STORE], 'readwrite');
        const expStore = tx.objectStore(EXPENSE_STORE);
        if (onlyLegacySeedWithoutSource) {
          expStore.clear();
        }
        for (const item of seeded) {
          expStore.put(item);
        }
        tx.objectStore(META_STORE).put({ key: SEEDED_KEY, value: true });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return { expenses: seeded, backend: 'indexeddb' };
    }

    if (!seededMeta?.value && expenses.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readwrite');
        tx.objectStore(META_STORE).put({ key: SEEDED_KEY, value: true });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    db.close();
    return { expenses, backend: 'indexeddb' };
  } catch {
    const alreadySeeded = localStorage.getItem(LS_SEEDED_KEY) === 'true';
    if (!alreadySeeded) {
      const seeded = getSeedExpenses(now);
      writeLocalStorageExpenses(seeded);
      localStorage.setItem(LS_SEEDED_KEY, 'true');
      return { expenses: seeded, backend: 'localstorage' };
    }
    return { expenses: readLocalStorageExpenses(), backend: 'localstorage' };
  }
}

export async function insertExpense(expense: Expense): Promise<void> {
  if (!isIndexedDbAvailable()) {
    const current = readLocalStorageExpenses().filter((item) => item.id !== expense.id);
    writeLocalStorageExpenses(sortExpensesDescending([expense, ...current]));
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([EXPENSE_STORE, META_STORE], 'readwrite');
      tx.objectStore(EXPENSE_STORE).put(expense);
      tx.objectStore(META_STORE).put({ key: SEEDED_KEY, value: true });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const current = readLocalStorageExpenses().filter((item) => item.id !== expense.id);
    writeLocalStorageExpenses(sortExpensesDescending([expense, ...current]));
  }
}

export async function updateExpense(expense: Expense): Promise<void> {
  return insertExpense(expense);
}

export async function removeExpense(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    const current = readLocalStorageExpenses().filter((item) => item.id !== id);
    writeLocalStorageExpenses(current);
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(EXPENSE_STORE, 'readwrite');
      tx.objectStore(EXPENSE_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const current = readLocalStorageExpenses().filter((item) => item.id !== id);
    writeLocalStorageExpenses(current);
  }
}

export async function replaceAllExpenses(items: Expense[]): Promise<Expense[]> {
  const sorted = sortExpensesDescending(items);
  if (!isIndexedDbAvailable()) {
    writeLocalStorageExpenses(sorted);
    localStorage.setItem(LS_SEEDED_KEY, 'true');
    return sorted;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([EXPENSE_STORE, META_STORE], 'readwrite');
      const store = tx.objectStore(EXPENSE_STORE);
      store.clear();
      for (const item of sorted) {
        store.put(item);
      }
      tx.objectStore(META_STORE).put({ key: SEEDED_KEY, value: true });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return sorted;
  } catch {
    writeLocalStorageExpenses(sorted);
    localStorage.setItem(LS_SEEDED_KEY, 'true');
    return sorted;
  }
}

export async function seedSampleExpenses(now: Date = new Date()): Promise<Expense[]> {
  return replaceAllExpenses(getSeedExpenses(now));
}

export async function loadRecurringTemplates(): Promise<RecurringTemplate[]> {
  if (!isIndexedDbAvailable()) {
    return readLocalStorageTemplates();
  }

  try {
    const db = await openDatabase();
    const items = await new Promise<RecurringTemplate[]>((resolve, reject) => {
      const tx = db.transaction(TEMPLATE_STORE, 'readonly');
      const req = tx.objectStore(TEMPLATE_STORE).getAll();
      req.onsuccess = () => resolve(normalizeLoadedTemplates(req.result as unknown[]));
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items;
  } catch {
    return readLocalStorageTemplates();
  }
}

export async function upsertRecurringTemplate(template: RecurringTemplate): Promise<void> {
  if (!isIndexedDbAvailable()) {
    const current = readLocalStorageTemplates().filter((t) => t.id !== template.id);
    writeLocalStorageTemplates([template, ...current].sort((a, b) => b.createdAt - a.createdAt));
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TEMPLATE_STORE, 'readwrite');
      tx.objectStore(TEMPLATE_STORE).put(template);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const current = readLocalStorageTemplates().filter((t) => t.id !== template.id);
    writeLocalStorageTemplates([template, ...current].sort((a, b) => b.createdAt - a.createdAt));
  }
}

export async function removeRecurringTemplate(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    writeLocalStorageTemplates(readLocalStorageTemplates().filter((t) => t.id !== id));
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TEMPLATE_STORE, 'readwrite');
      tx.objectStore(TEMPLATE_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    writeLocalStorageTemplates(readLocalStorageTemplates().filter((t) => t.id !== id));
  }
}

export async function replaceRecurringTemplates(
  templates: RecurringTemplate[],
): Promise<RecurringTemplate[]> {
  const sorted = [...templates].sort((a, b) => b.createdAt - a.createdAt);
  if (!isIndexedDbAvailable()) {
    writeLocalStorageTemplates(sorted);
    return sorted;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TEMPLATE_STORE, 'readwrite');
      const store = tx.objectStore(TEMPLATE_STORE);
      store.clear();
      for (const tpl of sorted) {
        store.put(tpl);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return sorted;
  } catch {
    writeLocalStorageTemplates(sorted);
    return sorted;
  }
}

export function getStoredCurrencySync(): CurrencyCode {
  try {
    if (typeof localStorage === 'undefined') {
      return DEFAULT_CURRENCY_CODE;
    }
    const raw = localStorage.getItem(LS_CURRENCY_KEY);
    return isSupportedCurrencyCode(raw) ? raw : DEFAULT_CURRENCY_CODE;
  } catch {
    return DEFAULT_CURRENCY_CODE;
  }
}

function writeLocalStorageCurrency(code: CurrencyCode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_CURRENCY_KEY, code);
    }
  } catch {
    // Ignore storage errors in restricted sandboxes
  }
}

export async function loadSelectedCurrency(): Promise<CurrencyCode> {
  const local = getStoredCurrencySync();
  if (!isIndexedDbAvailable()) {
    return local;
  }

  try {
    const db = await openDatabase();
    const record = await new Promise<{ key: string; value: unknown } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readonly');
        const req = tx.objectStore(META_STORE).get(CURRENCY_META_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; value: unknown } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();
    if (isSupportedCurrencyCode(record?.value)) {
      writeLocalStorageCurrency(record.value);
      return record.value;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveSelectedCurrency(code: CurrencyCode): Promise<void> {
  writeLocalStorageCurrency(code);
  if (!isIndexedDbAvailable()) {
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: CURRENCY_META_KEY, value: code });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage copy is already persisted
  }
}

export function getStoredBudgetSync(): number | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_BUDGET_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  } catch {
    return null;
  }
}

function writeLocalStorageBudget(cents: number | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (cents && cents > 0) {
      localStorage.setItem(LS_BUDGET_KEY, String(Math.round(cents)));
    } else {
      localStorage.removeItem(LS_BUDGET_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadMonthlyBudget(): Promise<number | null> {
  const local = getStoredBudgetSync();
  if (!isIndexedDbAvailable()) return local;

  try {
    const db = await openDatabase();
    const record = await new Promise<{ key: string; value: unknown } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readonly');
        const req = tx.objectStore(META_STORE).get(BUDGET_META_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; value: unknown } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();
    if (record && typeof record.value === 'number' && record.value > 0) {
      const clean = Math.round(record.value);
      writeLocalStorageBudget(clean);
      return clean;
    }
    if (record && record.value === null) {
      writeLocalStorageBudget(null);
      return null;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveMonthlyBudget(cents: number | null): Promise<void> {
  const clean = cents && cents > 0 ? Math.round(cents) : null;
  writeLocalStorageBudget(clean);
  if (!isIndexedDbAvailable()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: BUDGET_META_KEY, value: clean });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage copy is already persisted
  }
}

export function getStoredThemeSync(): ThemeMode {
  try {
    if (typeof localStorage === 'undefined') return 'light';
    const raw = localStorage.getItem(LS_THEME_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function writeLocalStorageTheme(theme: ThemeMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_THEME_KEY, theme);
    }
  } catch {
    // Ignore
  }
}

export async function loadThemeMode(): Promise<ThemeMode> {
  const local = getStoredThemeSync();
  if (!isIndexedDbAvailable()) return local;

  try {
    const db = await openDatabase();
    const record = await new Promise<{ key: string; value: unknown } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readonly');
        const req = tx.objectStore(META_STORE).get(THEME_META_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; value: unknown } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();
    if (record?.value === 'dark' || record?.value === 'light') {
      writeLocalStorageTheme(record.value);
      return record.value;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveThemeMode(theme: ThemeMode): Promise<void> {
  writeLocalStorageTheme(theme);
  if (!isIndexedDbAvailable()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: THEME_META_KEY, value: theme });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage copy is already persisted
  }
}

function writeLocalStorageTrip(config: TripConfig | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (config) {
      localStorage.setItem(LS_TRIP_KEY, JSON.stringify(config));
    } else {
      localStorage.removeItem(LS_TRIP_KEY);
    }
  } catch {
    // Ignore storage errors in restricted sandboxes
  }
}

export function getStoredTripConfigSync(): TripConfig | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_TRIP_KEY);
    if (!raw) return null;
    return sanitizeTripConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function loadTripConfig(): Promise<TripConfig | null> {
  const local = getStoredTripConfigSync();
  if (!isIndexedDbAvailable()) return local;

  try {
    const db = await openDatabase();
    const record = await new Promise<{ key: string; value: unknown } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(META_STORE, 'readonly');
        const req = tx.objectStore(META_STORE).get(TRIP_META_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; value: unknown } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();
    const stored = sanitizeTripConfig(record?.value);
    if (stored) {
      writeLocalStorageTrip(stored);
      return stored;
    }
    if (record && record.value === null) {
      writeLocalStorageTrip(null);
      return null;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveTripConfig(config: TripConfig | null): Promise<void> {
  const clean = sanitizeTripConfig(config);
  writeLocalStorageTrip(clean);
  if (!isIndexedDbAvailable()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key: TRIP_META_KEY, value: clean });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage copy is already persisted
  }
}
