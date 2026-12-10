import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb, isFirebaseConfigured } from './firebase';
import type { CurrencyCode, Expense } from '../types/expense';
import type { SharedSnapshot, WatchedDevice } from '../types/shared';

const LS_SHARE_CODE_KEY = 'pocket_ledger_share_code_v1';
const LS_SHARE_ENABLED_KEY = 'pocket_ledger_share_enabled_v1';
const LS_DEVICE_NAME_KEY = 'pocket_ledger_device_name_v1';
const LS_WATCHED_KEY = 'pocket_ledger_watched_devices_v1';

function generateCode(): string {
  // 5-digit numeric code, 10000-99999
  return String(Math.floor(10000 + Math.random() * 90000));
}

export function getOrCreateShareCode(): string {
  try {
    const existing = localStorage.getItem(LS_SHARE_CODE_KEY);
    if (existing && /^\d{5}$/.test(existing)) return existing;
    const next = generateCode();
    localStorage.setItem(LS_SHARE_CODE_KEY, next);
    return next;
  } catch {
    return generateCode();
  }
}

export function getShareEnabled(): boolean {
  try {
    return localStorage.getItem(LS_SHARE_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setShareEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(LS_SHARE_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function getDeviceName(): string {
  try {
    const v = localStorage.getItem(LS_DEVICE_NAME_KEY);
    if (v && v.trim()) return v.trim().slice(0, 24);
  } catch {
    // ignore
  }
  return 'My device';
}

export function setDeviceName(name: string): void {
  try {
    const clean = name.trim().slice(0, 24) || 'My device';
    localStorage.setItem(LS_DEVICE_NAME_KEY, clean);
  } catch {
    // ignore
  }
}

export function loadWatchedDevices(): WatchedDevice[] {
  try {
    const raw = localStorage.getItem(LS_WATCHED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d: any) =>
          d &&
          typeof d.code === 'string' &&
          /^\d{5}$/.test(d.code) &&
          typeof d.label === 'string',
      )
      .map((d: any) => ({
        code: d.code,
        label: String(d.label).slice(0, 32),
        addedAt: typeof d.addedAt === 'number' ? d.addedAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

export function saveWatchedDevices(devices: WatchedDevice[]): void {
  try {
    localStorage.setItem(LS_WATCHED_KEY, JSON.stringify(devices));
  } catch {
    // ignore
  }
}

export function addWatchedDevice(code: string, label?: string): WatchedDevice[] {
  const clean = code.trim();
  if (!/^\d{5}$/.test(clean)) return loadWatchedDevices();
  const current = loadWatchedDevices();
  if (current.some((d) => d.code === clean)) return current;
  const next: WatchedDevice[] = [
    { code: clean, label: (label || `Device ${clean}`).slice(0, 32), addedAt: Date.now() },
    ...current,
  ];
  saveWatchedDevices(next);
  return next;
}

export function removeWatchedDevice(code: string): WatchedDevice[] {
  const next = loadWatchedDevices().filter((d) => d.code !== code);
  saveWatchedDevices(next);
  return next;
}

export function renameWatchedDevice(code: string, label: string): WatchedDevice[] {
  const clean = label.trim().slice(0, 32) || `Device ${code}`;
  const next = loadWatchedDevices().map((d) => (d.code === code ? { ...d, label: clean } : d));
  saveWatchedDevices(next);
  return next;
}

function sanitizeExpense(e: Expense): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    id: String(e.id),
    amountCents: Math.round(Number(e.amountCents) || 0),
    source: typeof e.source === 'string' && e.source ? e.source : 'Expense',
    date: typeof e.date === 'string' ? e.date : '',
    createdAt: typeof e.createdAt === 'number' ? e.createdAt : 0,
  };
  if (e.category) clean.category = e.category;
  if (typeof e.note === 'string' && e.note.trim()) clean.note = e.note;
  return clean;
}

export async function publishSnapshot(params: {
  code: string;
  deviceName: string;
  currencyCode: CurrencyCode;
  monthlyBudgetCents: number | null;
  expenses: Expense[];
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured.');
  const ref = doc(db, 'pocketLedgerShares', params.code);
  const payload = {
    code: params.code,
    deviceName: params.deviceName || 'My device',
    currencyCode: params.currencyCode || 'AED',
    monthlyBudgetCents:
      typeof params.monthlyBudgetCents === 'number' && Number.isFinite(params.monthlyBudgetCents)
        ? Math.round(params.monthlyBudgetCents)
        : null,
    // Limit payload size: send most recent 500 expenses
    expenses: params.expenses.slice(0, 500).map(sanitizeExpense),
    updatedAt: Date.now(),
    updatedAtServer: serverTimestamp(),
  };
  await setDoc(ref, payload, { merge: false });
}

export async function unpublishSnapshot(code: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await deleteDoc(doc(db, 'pocketLedgerShares', code));
  } catch {
    // ignore
  }
}

export async function fetchSnapshotOnce(code: string): Promise<SharedSnapshot | null> {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured.');
  const snap = await getDoc(doc(db, 'pocketLedgerShares', code));
  if (!snap.exists()) return null;
  return normalizeSnapshot(snap.data(), code);
}

export function subscribeToSnapshot(
  code: string,
  onData: (snapshot: SharedSnapshot | null) => void,
  onError: (error: Error) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) {
    onError(new Error('Firebase is not configured.'));
    return null;
  }
  return onSnapshot(
    doc(db, 'pocketLedgerShares', code),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(normalizeSnapshot(snap.data(), code));
    },
    (err) => onError(err instanceof Error ? err : new Error('Failed to listen for updates.')),
  );
}

function normalizeSnapshot(data: any, fallbackCode: string): SharedSnapshot {
  const expenses = Array.isArray(data?.expenses) ? data.expenses : [];
  return {
    code: typeof data?.code === 'string' ? data.code : fallbackCode,
    deviceName: typeof data?.deviceName === 'string' ? data.deviceName : `Device ${fallbackCode}`,
    currencyCode: typeof data?.currencyCode === 'string' ? data.currencyCode : 'AED',
    monthlyBudgetCents:
      typeof data?.monthlyBudgetCents === 'number' ? data.monthlyBudgetCents : null,
    expenses: expenses.filter(
      (e: any) =>
        e &&
        typeof e.id === 'string' &&
        typeof e.amountCents === 'number' &&
        typeof e.source === 'string' &&
        typeof e.date === 'string',
    ),
    updatedAt: typeof data?.updatedAt === 'number' ? data.updatedAt : 0,
  } as SharedSnapshot;
}

export { isFirebaseConfigured };
