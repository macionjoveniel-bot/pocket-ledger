import type { Expense, ExpenseCategory } from '../types/expense';
import {
  inferCategoryFromSource,
  isExpenseCategory,
  normalizeExpenseSource,
  sortExpensesDescending,
} from './expenseLogic';

/** Maximum number of merchant → category mappings kept in memory. */
export const MERCHANT_MEMORY_LIMIT = 300;

export interface MerchantCategoryMemory {
  /** Normalized lookup key (lowercase, collapsed whitespace). */
  key: string;
  /** Preferred display spelling for the merchant. */
  source: string;
  category: ExpenseCategory;
  /** How many times this mapping has been confirmed. */
  count: number;
  /** Epoch ms of the latest confirmation. */
  updatedAt: number;
}

export type CategoryOrigin = 'learned' | 'history' | 'keyword' | 'default';

export interface ResolvedMerchantCategory {
  category: ExpenseCategory;
  origin: CategoryOrigin;
  /** Confirmations behind a learned mapping, when `origin === 'learned'`. */
  learnedCount?: number;
}

export type SuggestionMatch = 'prefix' | 'word' | 'substring' | 'fuzzy' | 'frequent';

export interface MerchantSuggestion {
  source: string;
  /** Normalized lookup key. */
  key: string;
  category?: ExpenseCategory;
  /** Times this merchant appears in the ledger (or learned confirmations, whichever is larger). */
  count: number;
  /** ISO date of the most recent matching expense. */
  lastDate?: string;
  /** Amount of the most recent matching expense. */
  lastAmountCents?: number;
  /** True when a learned mapping exists for this merchant. */
  learned: boolean;
  match: SuggestionMatch;
  score: number;
}

export interface MerchantSuggestionOptions {
  expenses: Expense[];
  memory?: MerchantCategoryMemory[];
  query: string;
  limit?: number;
}

interface MerchantCandidate {
  key: string;
  source: string;
  count: number;
  lastDate?: string;
  lastCreatedAt: number;
  lastAmountCents?: number;
  category?: ExpenseCategory;
  categoryDate?: string;
  categoryCreatedAt?: number;
  learned: boolean;
}

/** Normalizes a merchant into the key used by memory and suggestions. */
export function merchantKey(rawSource: string): string {
  return normalizeExpenseSource(rawSource).toLowerCase();
}

/**
 * Adds one confirmation of `source → category`. The latest category always
 * wins, so a correction overrides an older learned value.
 */
export function learnMerchantCategory(
  memory: MerchantCategoryMemory[],
  rawSource: string,
  category: ExpenseCategory,
  now: number = Date.now(),
): MerchantCategoryMemory[] {
  const key = merchantKey(rawSource);
  const source = normalizeExpenseSource(rawSource);
  if (!key || !source) return memory;

  const existing = memory.find((entry) => entry.key === key);
  const next = existing
    ? memory.map((entry) =>
        entry.key === key
          ? {
              ...entry,
              source,
              category,
              count: entry.count + 1,
              updatedAt: now,
            }
          : entry,
      )
    : [...memory, { key, source, category, count: 1, updatedAt: now }];

  return pruneMerchantMemory(next);
}

/** Keeps the most recently confirmed mappings up to `limit`. */
export function pruneMerchantMemory(
  memory: MerchantCategoryMemory[],
  limit: number = MERCHANT_MEMORY_LIMIT,
): MerchantCategoryMemory[] {
  if (memory.length <= limit) return memory;
  return [...memory].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
}

/** Validates untrusted persisted data (localStorage) into a clean memory list. */
export function sanitizeMerchantMemory(raw: unknown): MerchantCategoryMemory[] {
  if (!Array.isArray(raw)) return [];

  const byKey = new Map<string, MerchantCategoryMemory>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const source = typeof record.source === 'string' ? normalizeExpenseSource(record.source) : '';
    const key =
      typeof record.key === 'string' && record.key.trim()
        ? record.key.trim().toLowerCase()
        : merchantKey(source);

    if (!key || !source || !isExpenseCategory(record.category)) continue;

    const countValue = Number(record.count);
    const count = Number.isFinite(countValue) ? Math.max(1, Math.floor(countValue)) : 1;
    const updatedValue = Number(record.updatedAt);
    const updatedAt = Number.isFinite(updatedValue) ? updatedValue : 0;

    const entry: MerchantCategoryMemory = {
      key,
      source,
      category: record.category,
      count,
      updatedAt,
    };

    const previous = byKey.get(key);
    if (!previous || entry.updatedAt >= previous.updatedAt) {
      byKey.set(key, entry);
    }
  }

  return pruneMerchantMemory([...byKey.values()]);
}

/**
 * Resolves the category for a merchant with the strongest available signal:
 * learned mapping → most recent ledger entry → keyword heuristic.
 */
export function resolveMerchantCategory(
  rawSource: string,
  expenses: Expense[] = [],
  memory: MerchantCategoryMemory[] = [],
): ResolvedMerchantCategory {
  const key = merchantKey(rawSource);
  if (!key) return { category: 'other', origin: 'default' };

  const learned = memory.find((entry) => entry.key === key);
  if (learned) {
    return { category: learned.category, origin: 'learned', learnedCount: learned.count };
  }

  for (const item of sortExpensesDescending(expenses)) {
    if (merchantKey(item.source || '') === key && isExpenseCategory(item.category)) {
      return { category: item.category, origin: 'history' };
    }
  }

  const keywordCategory = inferCategoryFromSource(rawSource, []);
  return keywordCategory === 'other'
    ? { category: 'other', origin: 'default' }
    : { category: keywordCategory, origin: 'keyword' };
}

/**
 * Ranked merchant suggestions for the autocomplete field. Pure and deterministic:
 * prefix beats word-prefix beats substring beats a small typo tolerance, with
 * frequency, learned mappings and recency as tie-breakers.
 */
export function getMerchantSuggestions({
  expenses,
  memory = [],
  query,
  limit = 6,
}: MerchantSuggestionOptions): MerchantSuggestion[] {
  const candidates = buildCandidates(expenses, memory);
  const normalizedQuery = merchantKey(query);
  const maxResults = Math.max(0, limit);
  if (maxResults === 0) return [];

  if (!normalizedQuery) {
    return candidates
      .sort(compareFrequent)
      .slice(0, maxResults)
      .map((candidate) => toSuggestion(candidate, 'frequent', candidate.count + (candidate.learned ? 0.5 : 0)));
  }

  const scored: MerchantSuggestion[] = [];
  for (const candidate of candidates) {
    if (candidate.key === normalizedQuery) continue;

    const match = matchCandidate(candidate.key, normalizedQuery);
    if (!match) continue;

    const countBonus = Math.min(candidate.count, 20) * 5;
    const learnedBonus = candidate.learned ? 15 : 0;
    scored.push(
      toSuggestion(candidate, match.kind, match.base + countBonus + learnedBonus),
    );
  }

  const lastCreatedAtByKey = new Map(
    candidates.map((candidate) => [candidate.key, candidate.lastCreatedAt] as const),
  );

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aCreatedAt = lastCreatedAtByKey.get(a.key) ?? 0;
    const bCreatedAt = lastCreatedAtByKey.get(b.key) ?? 0;
    if (bCreatedAt !== aCreatedAt) return bCreatedAt - aCreatedAt;
    return a.source.localeCompare(b.source);
  });

  return scored.slice(0, maxResults);
}

function buildCandidates(
  expenses: Expense[],
  memory: MerchantCategoryMemory[],
): MerchantCandidate[] {
  const byKey = new Map<string, MerchantCandidate>();

  for (const item of expenses) {
    const key = merchantKey(item.source || '');
    if (!key) continue;

    const display = normalizeExpenseSource(item.source);
    let candidate = byKey.get(key);
    if (!candidate) {
      candidate = {
        key,
        source: display,
        count: 1,
        lastDate: item.date,
        lastCreatedAt: item.createdAt,
        lastAmountCents: item.amountCents,
        learned: false,
      };
      byKey.set(key, candidate);
    } else {
      candidate.count += 1;
      if (
        item.date > (candidate.lastDate ?? '') ||
        (item.date === candidate.lastDate && item.createdAt > candidate.lastCreatedAt)
      ) {
        candidate.source = display;
        candidate.lastDate = item.date;
        candidate.lastCreatedAt = item.createdAt;
        candidate.lastAmountCents = item.amountCents;
      }
    }

    if (isExpenseCategory(item.category)) {
      const isNewerCategory =
        candidate.category === undefined ||
        item.date > (candidate.categoryDate ?? '') ||
        (item.date === candidate.categoryDate &&
          item.createdAt > (candidate.categoryCreatedAt ?? 0));
      if (isNewerCategory) {
        candidate.category = item.category;
        candidate.categoryDate = item.date;
        candidate.categoryCreatedAt = item.createdAt;
      }
    }
  }

  for (const entry of memory) {
    const existing = byKey.get(entry.key);
    if (existing) {
      existing.learned = true;
      existing.category = entry.category;
      existing.count = Math.max(existing.count, entry.count);
    } else {
      byKey.set(entry.key, {
        key: entry.key,
        source: entry.source,
        count: entry.count,
        learned: true,
        category: entry.category,
        lastCreatedAt: 0,
      });
    }
  }

  return [...byKey.values()];
}

function compareFrequent(a: MerchantCandidate, b: MerchantCandidate): number {
  if (b.count !== a.count) return b.count - a.count;
  if (b.lastCreatedAt !== a.lastCreatedAt) return b.lastCreatedAt - a.lastCreatedAt;
  if ((b.lastDate ?? '') !== (a.lastDate ?? '')) {
    return (b.lastDate ?? '').localeCompare(a.lastDate ?? '');
  }
  return a.source.localeCompare(b.source);
}

function toSuggestion(
  candidate: MerchantCandidate,
  match: SuggestionMatch,
  score: number,
): MerchantSuggestion {
  return {
    source: candidate.source,
    key: candidate.key,
    category: candidate.category,
    count: candidate.count,
    lastDate: candidate.lastDate,
    lastAmountCents: candidate.lastAmountCents,
    learned: candidate.learned,
    match,
    score,
  };
}

interface MatchResult {
  kind: Exclude<SuggestionMatch, 'frequent'>;
  base: number;
}

function matchCandidate(key: string, query: string): MatchResult | null {
  if (key.startsWith(query)) return { kind: 'prefix', base: 1200 };
  if (key.split(/\s+/).some((token) => token.startsWith(query))) {
    return { kind: 'word', base: 1000 };
  }
  if (key.includes(query)) return { kind: 'substring', base: 800 };

  const maxDistance = query.length >= 6 ? 2 : query.length >= 3 ? 1 : 0;
  if (maxDistance === 0) return null;

  const distance = bestEditDistance(query, key);
  if (distance > maxDistance) return null;
  return { kind: 'fuzzy', base: 650 - distance * 100 };
}

/** Smallest Levenshtein distance between `query` and the whole key or any of its words. */
export function bestEditDistance(query: string, key: string): number {
  const words = key.split(/\s+/).filter(Boolean);
  let best = boundedLevenshtein(query, key);
  for (const word of words) {
    const distance = boundedLevenshtein(query, word);
    if (distance < best) best = distance;
  }
  return best;
}

export function boundedLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = new Array<number>(b.length + 1);
  let current = new Array<number>(b.length + 1);
  for (let column = 0; column <= b.length; column += 1) {
    previous[column] = column;
  }

  for (let row = 1; row <= a.length; row += 1) {
    current[0] = row;
    const char = a[row - 1];
    for (let column = 1; column <= b.length; column += 1) {
      const cost = char === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + cost,
      );
    }
    const swap = previous;
    previous = current;
    current = swap;
  }

  return previous[b.length];
}
