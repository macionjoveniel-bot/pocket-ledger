import test from 'node:test';
import assert from 'node:assert/strict';
import type { Expense } from '../types/expense';
import {
  bestEditDistance,
  boundedLevenshtein,
  getMerchantSuggestions,
  learnMerchantCategory,
  merchantKey,
  pruneMerchantMemory,
  resolveMerchantCategory,
  sanitizeMerchantMemory,
  type MerchantCategoryMemory,
} from './merchantMemory';

let expenseCounter = 0;

function expense(
  source: string,
  overrides: Partial<Omit<Expense, 'source'>> = {},
): Expense {
  expenseCounter += 1;
  return {
    id: `exp-${expenseCounter}`,
    amountCents: 1000,
    source,
    date: '2026-12-01',
    createdAt: expenseCounter,
    ...overrides,
  };
}

function memoryEntry(
  source: string,
  category: Expense['category'],
  count: number,
  updatedAt: number,
): MerchantCategoryMemory {
  return {
    key: merchantKey(source),
    source,
    category: category ?? 'other',
    count,
    updatedAt,
  };
}

test('merchantKey lowercases, trims and collapses whitespace', () => {
  assert.equal(merchantKey('  Carrefour   Market '), 'carrefour market');
  assert.equal(merchantKey('ADNOC'), 'adnoc');
  assert.equal(merchantKey(''), '');
});

test('learnMerchantCategory inserts a normalized mapping', () => {
  const memory = learnMerchantCategory([], '  carrefour  ', 'groceries', 100);

  assert.equal(memory.length, 1);
  assert.equal(memory[0].key, 'carrefour');
  assert.equal(memory[0].source, 'Carrefour');
  assert.equal(memory[0].category, 'groceries');
  assert.equal(memory[0].count, 1);
  assert.equal(memory[0].updatedAt, 100);
});

test('learnMerchantCategory dedupes case-insensitively and counts confirmations', () => {
  let memory = learnMerchantCategory([], 'carrefour', 'groceries', 100);
  memory = learnMerchantCategory(memory, '  CARREFOUR ', 'groceries', 200);

  assert.equal(memory.length, 1);
  assert.equal(memory[0].count, 2);
  assert.equal(memory[0].updatedAt, 200);
});

test('learnMerchantCategory lets the latest category win', () => {
  let memory = learnMerchantCategory([], 'talabat', 'dining', 100);
  memory = learnMerchantCategory(memory, 'Talabat', 'other', 200);

  assert.equal(memory.length, 1);
  assert.equal(memory[0].category, 'other');
  assert.equal(memory[0].count, 2);
});

test('learnMerchantCategory ignores blank sources and prunes old entries', () => {
  assert.deepEqual(learnMerchantCategory([], '   ', 'dining', 1), []);

  let memory: MerchantCategoryMemory[] = [];
  memory = learnMerchantCategory(memory, 'one', 'other', 10);
  memory = learnMerchantCategory(memory, 'two', 'other', 20);
  memory = learnMerchantCategory(memory, 'three', 'other', 30);

  const pruned = pruneMerchantMemory(memory, 2);
  assert.equal(pruned.length, 2);
  assert.deepEqual(
    pruned.map((entry) => entry.key),
    ['three', 'two'],
  );
});

test('sanitizeMerchantMemory drops invalid records and keeps the newest duplicate', () => {
  const memory = sanitizeMerchantMemory([
    { key: 'netflix', source: 'Netflix', category: 'bills', count: 2, updatedAt: 10 },
    { key: 'netflix', source: 'Netflix', category: 'other', count: 1, updatedAt: 5 },
    { key: 'bad', source: 'Bad', category: 'nope', count: 1, updatedAt: 1 },
    { key: '', source: '', category: 'bills', count: 1, updatedAt: 1 },
    null,
    { key: 'lulu', source: '  lulu   hypermarket ', category: 'groceries', count: '3', updatedAt: '7' },
  ]);

  assert.equal(memory.length, 2);
  const netflix = memory.find((entry) => entry.key === 'netflix');
  assert.equal(netflix?.category, 'bills');
  assert.equal(netflix?.count, 2);
  assert.equal(netflix?.updatedAt, 10);

  const lulu = memory.find((entry) => entry.key === 'lulu');
  assert.equal(lulu?.source, 'Lulu hypermarket');
  assert.equal(lulu?.count, 3);
  assert.equal(lulu?.updatedAt, 7);
});

test('sanitizeMerchantMemory tolerates non-arrays', () => {
  assert.deepEqual(sanitizeMerchantMemory(null), []);
  assert.deepEqual(sanitizeMerchantMemory({ key: 'x' }), []);
  assert.deepEqual(sanitizeMerchantMemory('nope'), []);
});

test('resolveMerchantCategory prefers a learned mapping', () => {
  const resolved = resolveMerchantCategory(
    'carrefour',
    [expense('Carrefour', { category: 'groceries', date: '2026-12-08' })],
    [memoryEntry('Carrefour', 'shopping', 4, 999)],
  );

  assert.deepEqual(resolved, { category: 'shopping', origin: 'learned', learnedCount: 4 });
});

test('resolveMerchantCategory falls back to the most recent ledger entry', () => {
  const resolved = resolveMerchantCategory(
    'Carrefour',
    [
      expense('Carrefour', { category: 'groceries', date: '2026-12-01' }),
      expense('Carrefour', { category: 'shopping', date: '2026-12-08' }),
    ],
    [],
  );

  assert.deepEqual(resolved, { category: 'shopping', origin: 'history' });
});

test('resolveMerchantCategory falls back to keyword heuristics', () => {
  assert.deepEqual(resolveMerchantCategory('Talabat', [], []), {
    category: 'dining',
    origin: 'keyword',
  });
  assert.deepEqual(resolveMerchantCategory('Careem', [], []), {
    category: 'transport',
    origin: 'keyword',
  });
});

test('resolveMerchantCategory returns other/default for unknown merchants', () => {
  assert.deepEqual(resolveMerchantCategory('Random Thing', [], []), {
    category: 'other',
    origin: 'default',
  });
  assert.deepEqual(resolveMerchantCategory('   ', [], []), {
    category: 'other',
    origin: 'default',
  });
});

test('empty query returns frequent stores ordered by count then recency', () => {
  const expenses = [
    expense('Carrefour', { date: '2026-12-08', createdAt: 40 }),
    expense('Carrefour', { date: '2026-12-05', createdAt: 30 }),
    expense('Carrefour', { date: '2026-12-02', createdAt: 20 }),
    expense('Talabat', { date: '2026-12-07', createdAt: 35 }),
    expense('Talabat', { date: '2026-12-03', createdAt: 25 }),
    expense('ADNOC', { date: '2026-12-06', createdAt: 33 }),
  ];

  const suggestions = getMerchantSuggestions({ expenses, query: '', limit: 5 });

  assert.deepEqual(
    suggestions.map((suggestion) => suggestion.source),
    ['Carrefour', 'Talabat', 'ADNOC'],
  );
  assert.equal(suggestions[0].count, 3);
  assert.equal(suggestions[0].match, 'frequent');
});

test('a larger learned count raises a merchant in the frequent list', () => {
  const expenses = [expense('Carrefour'), expense('Talabat')];

  const suggestions = getMerchantSuggestions({
    expenses,
    memory: [memoryEntry('Talabat', 'dining', 9, 50)],
    query: '',
  });

  assert.equal(suggestions[0].source, 'Talabat');
  assert.equal(suggestions[0].count, 9);
  assert.equal(suggestions[0].learned, true);
});

test('prefix matches rank above substring matches even with less history', () => {
  const expenses = [
    expense('Carrefour'),
    ...Array.from({ length: 20 }, () => expense('Discar')),
  ];

  const suggestions = getMerchantSuggestions({ expenses, query: 'car' });

  assert.equal(suggestions[0].source, 'Carrefour');
  assert.equal(suggestions[0].match, 'prefix');
  assert.equal(suggestions[1].source, 'Discar');
  assert.equal(suggestions[1].match, 'substring');
});

test('word-prefix matches work for multi-word merchants', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Lulu Hypermarket'), expense('Talabat')],
    query: 'hyper',
  });

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].source, 'Lulu Hypermarket');
  assert.equal(suggestions[0].match, 'word');
});

test('substring matches are case-insensitive', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Carrefour')],
    query: 'REFOUR',
  });

  assert.equal(suggestions[0].source, 'Carrefour');
  assert.equal(suggestions[0].match, 'substring');
});

test('tolerates small typos in merchant names', () => {
  const expenses = [expense('Carrefour'), expense('Talabat')];

  assert.equal(
    getMerchantSuggestions({ expenses, query: 'carrefor' })[0].source,
    'Carrefour',
  );
  assert.equal(
    getMerchantSuggestions({ expenses, query: 'talabt' })[0].source,
    'Talabat',
  );
});

test('does not fuzzy-match very short queries', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Carrefour')],
    query: 'cz',
  });

  assert.deepEqual(suggestions, []);
});

test('excludes the merchant already typed exactly', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Carrefour')],
    query: 'Carrefour',
  });

  assert.deepEqual(suggestions, []);
});

test('respects the result limit and returns nothing for limit 0', () => {
  const expenses = ['A', 'B', 'C', 'D'].map((source) => expense(source));

  assert.equal(getMerchantSuggestions({ expenses, query: '', limit: 2 }).length, 2);
  assert.deepEqual(getMerchantSuggestions({ expenses, query: '', limit: 0 }), []);
});

test('suggestions carry the latest amount, date and category from history', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [
      expense('Carrefour', {
        category: 'groceries',
        amountCents: 9500,
        date: '2026-12-01',
        createdAt: 10,
      }),
      expense('Carrefour', {
        category: 'shopping',
        amountCents: 14250,
        date: '2026-12-08',
        createdAt: 20,
      }),
    ],
    query: 'car',
  });

  assert.equal(suggestions[0].lastAmountCents, 14250);
  assert.equal(suggestions[0].lastDate, '2026-12-08');
  assert.equal(suggestions[0].category, 'shopping');
  assert.equal(suggestions[0].count, 2);
  assert.equal(suggestions[0].learned, false);
});

test('learned categories override history categories in suggestions', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Carrefour', { category: 'groceries' })],
    memory: [memoryEntry('Carrefour', 'shopping', 3, 100)],
    query: 'car',
  });

  assert.equal(suggestions[0].category, 'shopping');
  assert.equal(suggestions[0].learned, true);
  assert.equal(suggestions[0].count, 3);
});

test('learned merchants with no ledger history still appear', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [],
    memory: [memoryEntry('Netflix', 'bills', 4, 100)],
    query: 'net',
  });

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].source, 'Netflix');
  assert.equal(suggestions[0].category, 'bills');
  assert.equal(suggestions[0].learned, true);
  assert.equal(suggestions[0].lastDate, undefined);
});

test('returns no suggestions when nothing matches', () => {
  const suggestions = getMerchantSuggestions({
    expenses: [expense('Carrefour')],
    query: 'zzzzzz',
  });

  assert.deepEqual(suggestions, []);
});

test('boundedLevenshtein computes edit distance', () => {
  assert.equal(boundedLevenshtein('kitten', 'sitting'), 3);
  assert.equal(boundedLevenshtein('', 'abc'), 3);
  assert.equal(boundedLevenshtein('abc', ''), 3);
  assert.equal(boundedLevenshtein('same', 'same'), 0);
  assert.equal(boundedLevenshtein('carrefor', 'carrefour'), 1);
});

test('bestEditDistance checks the whole key and each word', () => {
  assert.equal(bestEditDistance('hypermarket', 'lulu hypermarket'), 0);
  assert.equal(bestEditDistance('hypermrkt', 'lulu hypermarket'), 2);
  assert.equal(bestEditDistance('lulu', 'lulu hypermarket'), 0);
});
