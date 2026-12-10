import type { ExpenseCategory } from '../types/expense';
import {
  learnMerchantCategory,
  sanitizeMerchantMemory,
  type MerchantCategoryMemory,
} from '../utils/merchantMemory';

const LS_MERCHANT_MEMORY_KEY = 'pocket_ledger_merchant_memory_v1';

/** Reads learned merchant mappings from localStorage, tolerating bad data. */
export function loadMerchantMemorySync(): MerchantCategoryMemory[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LS_MERCHANT_MEMORY_KEY);
    if (!raw) return [];
    return sanitizeMerchantMemory(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveMerchantMemory(memory: MerchantCategoryMemory[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_MERCHANT_MEMORY_KEY, JSON.stringify(memory));
    }
  } catch {
    // Ignore storage errors in restricted sandboxes
  }
}

/**
 * Records that `source` belongs to `category` and returns the updated list.
 * The latest choice always wins, so correcting a category teaches the app.
 */
export function rememberMerchantCategory(
  rawSource: string,
  category: ExpenseCategory,
  now: number = Date.now(),
): MerchantCategoryMemory[] {
  const next = learnMerchantCategory(loadMerchantMemorySync(), rawSource, category, now);
  saveMerchantMemory(next);
  return next;
}

export function clearMerchantMemory(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LS_MERCHANT_MEMORY_KEY);
    }
  } catch {
    // Ignore storage errors in restricted sandboxes
  }
}

export { LS_MERCHANT_MEMORY_KEY };
