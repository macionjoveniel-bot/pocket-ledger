import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupJson,
  buildCategoryBreakdown,
  buildExpensesCsv,
  buildMerchantBreakdown,
  buildMonthlySummary,
  capitalizeFirstLetter,
  computeBudgetStatus,
  computeDueRecurringEntries,
  computeMonthDelta,
  convertToMainCents,
  convertToTripCents,
  filterExpenses,
  formatCurrencyFromCents,
  formatDisplayDate,
  formatMonthHeading,
  getMonthlyTotalCents,
  getSeedExpenses,
  getSourceRecommendations,
  groupExpensesByMonth,
  inferCategoryFromSource,
  isValidIsoDate,
  normalizeExpenseNote,
  normalizeExpenseSource,
  parseAmountToCents,
  parseBackupPayload,
  shiftMonthKey,
  sortExpensesDescending,
  validateExpenseInput,
} from './expenseLogic';
import type { Expense, RecurringTemplate } from '../types/expense';

test('capitalizeFirstLetter and normalizeExpenseSource capitalize first character cleanly', () => {
  assert.equal(capitalizeFirstLetter('carrefour'), 'Carrefour');
  assert.equal(capitalizeFirstLetter('  spinneys market'), '  Spinneys market');
  assert.equal(capitalizeFirstLetter('ADNOC'), 'ADNOC');
  assert.equal(capitalizeFirstLetter(''), '');
  assert.equal(normalizeExpenseSource('  lulu   hypermarket '), 'Lulu hypermarket');
});

test('parseAmountToCents parses valid AED currency inputs accurately', () => {
  assert.deepEqual(parseAmountToCents('42.50'), { valid: true, cents: 4250 });
  assert.deepEqual(parseAmountToCents('  AED 1,250.5 '), { valid: true, cents: 125050 });
  assert.deepEqual(parseAmountToCents('Dhs 19'), { valid: true, cents: 1900 });
  assert.deepEqual(parseAmountToCents('0.01'), { valid: true, cents: 1 });
});

test('parseAmountToCents rejects empty, zero, negative, and malformed amounts', () => {
  assert.equal(parseAmountToCents('').valid, false);
  assert.equal(parseAmountToCents('0').valid, false);
  assert.equal(parseAmountToCents('0.00').valid, false);
  assert.equal(parseAmountToCents('-12.50').valid, false);
  assert.equal(parseAmountToCents('12.345').valid, false);
  assert.equal(parseAmountToCents('abc').valid, false);
  assert.equal(parseAmountToCents('1000000.00').valid, false);
});

test('isValidIsoDate checks calendar validity including leap years', () => {
  assert.equal(isValidIsoDate('2026-12-07'), true);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2026-04-31'), false);
  assert.equal(isValidIsoDate('2026-13-01'), false);
  assert.equal(isValidIsoDate('12/07/2026'), false);
});

test('validateExpenseInput validates amount, source, and date together', () => {
  const ok = validateExpenseInput('18.75', 'carrefour', '2026-12-07');
  assert.deepEqual(ok, {
    valid: true,
    amountCents: 1875,
    source: 'Carrefour',
    date: '2026-12-07',
  });

  const bad = validateExpenseInput('', '   ', '2026-02-30');
  assert.equal(bad.valid, false);
  if (!bad.valid) {
    assert.ok(bad.errors.amount);
    assert.ok(bad.errors.source);
    assert.ok(bad.errors.date);
  }
});

test('getSourceRecommendations ranks repeating stores and filters by query', () => {
  const list: Expense[] = [
    { id: '1', amountCents: 1000, source: 'Carrefour', date: '2026-12-01', createdAt: 100, category: 'other' },
    { id: '2', amountCents: 2000, source: 'Carrefour', date: '2026-12-05', createdAt: 200, category: 'other' },
    { id: '3', amountCents: 3000, source: 'ADNOC', date: '2026-12-06', createdAt: 300 },
    { id: '4', amountCents: 4000, source: 'Careem', date: '2026-12-04', createdAt: 250 },
    { id: '5', amountCents: 1500, source: 'Talabat', date: '2026-12-03', createdAt: 150 },
  ];

  const topAll = getSourceRecommendations(list, '', 4);
  assert.equal(topAll[0].source, 'Carrefour');
  assert.equal(topAll[0].count, 2);

  const prefixFiltered = getSourceRecommendations(list, 'ca', 5);
  assert.deepEqual(
    prefixFiltered.map((r) => r.source),
    ['Carrefour', 'Careem'],
  );

  // Exact match is excluded from autocomplete suggestions once fully typed
  const exactFiltered = getSourceRecommendations(list, 'carrefour', 5);
  assert.equal(exactFiltered.length, 0);
});

test('sortExpensesDescending orders newest date first, then newest createdAt', () => {
  const list: Expense[] = [
    { id: '1', amountCents: 1000, source: 'ADNOC', date: '2026-11-01', createdAt: 100 },
    { id: '2', amountCents: 2000, source: 'Carrefour', date: '2026-12-07', createdAt: 50 },
    { id: '3', amountCents: 3000, source: 'Talabat', date: '2026-12-07', createdAt: 200 },
  ];
  const sorted = sortExpensesDescending(list);
  assert.deepEqual(
    sorted.map((e) => e.id),
    ['3', '2', '1'],
  );
});

test('getMonthlyTotalCents and computeMonthDelta aggregate integer cents cleanly', () => {
  const list: Expense[] = [
    { id: '1', amountCents: 1050, source: 'Carrefour', date: '2026-12-01', createdAt: 1 },
    { id: '2', amountCents: 2025, source: 'ADNOC', date: '2026-12-07', createdAt: 2 },
    { id: '3', amountCents: 5000, source: 'DEWA', date: '2026-11-15', createdAt: 3 },
  ];

  assert.deepEqual(getMonthlyTotalCents(list, '2026-12'), { totalCents: 3075, count: 2 });
  assert.deepEqual(getMonthlyTotalCents(list, '2026-11'), { totalCents: 5000, count: 1 });
  assert.deepEqual(getMonthlyTotalCents(list, '2026-10'), { totalCents: 0, count: 0 });

  assert.deepEqual(computeMonthDelta(3075, 5000), { diffCents: 1925, direction: 'down' });
  assert.deepEqual(computeMonthDelta(6000, 5000), { diffCents: 1000, direction: 'up' });
  assert.deepEqual(computeMonthDelta(5000, 5000), { diffCents: 0, direction: 'same' });
});

test('shiftMonthKey and buildMonthlySummary handle year rollovers and ranges', () => {
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  assert.equal(shiftMonthKey('2025-12', 2), '2026-02');

  const list: Expense[] = [
    { id: 'a', amountCents: 1500, source: 'ADNOC', date: '2025-11-10', createdAt: 1 },
    { id: 'b', amountCents: 2500, source: 'Carrefour', date: '2026-02-04', createdAt: 2 },
  ];

  const sixMonths = buildMonthlySummary(list, '2026-02', '6m');
  assert.equal(sixMonths.length, 6);
  assert.equal(sixMonths[0].monthKey, '2025-09');
  assert.equal(sixMonths[5].monthKey, '2026-02');
  assert.equal(sixMonths[5].isCurrentMonth, true);
  assert.equal(sixMonths[2].totalCents, 1500);
  assert.equal(sixMonths[5].totalCents, 2500);

  const allMonths = buildMonthlySummary(list, '2026-02', 'all');
  assert.deepEqual(
    allMonths.map((m) => m.monthKey),
    ['2025-11', '2025-12', '2026-01', '2026-02'],
  );
});

test('formatting helpers produce clean AED output', () => {
  assert.equal(formatCurrencyFromCents(128450), 'AED 1,284.50');
  assert.equal(formatDisplayDate('2026-12-07'), 'Dec 7, 2026');
  assert.equal(formatMonthHeading('2026-12'), 'December 2026');
});

test('getSeedExpenses produces valid sorted UAE expenses with sources across recent months', () => {
  const fixedNow = new Date(2026, 11, 7, 12, 0, 0);
  const seed = getSeedExpenses(fixedNow);
  assert.ok(seed.length >= 10);
  for (const item of seed) {
    assert.ok(item.amountCents > 0);
    assert.ok(item.source.length > 0);
    assert.equal(isValidIsoDate(item.date), true);
  }
  assert.ok(seed[0].date >= seed[seed.length - 1].date);
});

test('multi-currency support handles PHP and other currencies across formatting, parsing, and CSV', () => {
  assert.equal(formatCurrencyFromCents(128450, 'PHP'), '₱1,284.50');
  assert.equal(formatCurrencyFromCents(128450, 'USD'), '$1,284.50');
  assert.equal(formatCurrencyFromCents(128450, 'EUR'), '€1,284.50');
  assert.equal(formatCurrencyFromCents(128450, 'SAR'), 'SAR 1,284.50');

  assert.deepEqual(parseAmountToCents('₱ 1,250.50', 'PHP'), { valid: true, cents: 125050 });
  assert.deepEqual(parseAmountToCents('PHP 350.25', 'PHP'), { valid: true, cents: 35025 });

  const badZero = parseAmountToCents('0', 'PHP');
  assert.equal(badZero.valid, false);
  if (!badZero.valid) {
    assert.ok(badZero.error.includes('₱0.00'));
  }

  const csv = buildExpensesCsv(
    [
      {
        id: 'p1',
        amountCents: 25075,
        source: 'Jollibee',
        category: 'dining',
        note: 'Chickenjoy',
        date: '2026-12-08',
        createdAt: 1,
      },
    ],
    'PHP',
  );
  assert.equal(
    csv,
    'Date,Store or Merchant,Category,Amount (PHP),Note\n2026-12-08,"Jollibee",Dining,250.75,"Chickenjoy"',
  );
});

test('inferCategoryFromSource uses history first and falls back to store keywords', () => {
  const history: Expense[] = [
    {
      id: 'h1',
      amountCents: 5000,
      source: 'Custom Shop',
      category: 'health',
      date: '2026-12-01',
      createdAt: 100,
    },
  ];
  assert.equal(inferCategoryFromSource('Custom Shop', history), 'health');
  assert.equal(inferCategoryFromSource('Puregold Supermarket'), 'groceries');
  assert.equal(inferCategoryFromSource('GrabFood'), 'dining');
  assert.equal(inferCategoryFromSource('Meralco'), 'bills');
  assert.equal(inferCategoryFromSource('Random Place'), 'other');
  assert.equal(normalizeExpenseNote('  quick   note \n '), 'quick note');
});

test('computeBudgetStatus tracks remaining, warning, and overage accurately', () => {
  const ok = computeBudgetStatus(50_000, 100_000, '2026-12-22'); // 10 days left (22..31)
  assert.ok(ok);
  assert.equal(ok.percentUsed, 50);
  assert.equal(ok.remainingCents, 50_000);
  assert.equal(ok.isOverBudget, false);
  assert.equal(ok.isWarning, false);
  assert.equal(ok.daysLeftInMonth, 10);
  assert.equal(ok.safeToSpendCents, 5_000);
  assert.equal(ok.dailyAllowanceCents, 5_000);

  const warn = computeBudgetStatus(85_000, 100_000, '2026-12-22');
  assert.ok(warn);
  assert.equal(warn.isWarning, true);
  assert.equal(warn.isOverBudget, false);

  const over = computeBudgetStatus(120_000, 100_000, '2026-12-22');
  assert.ok(over);
  assert.equal(over.isOverBudget, true);
  assert.equal(over.overageCents, 20_000);
  assert.equal(over.safeToSpendCents, 0);
  assert.equal(over.dailyAllowanceCents, 0);
});

test('category/merchant breakdowns and filterExpenses work accurately', () => {
  const list: Expense[] = [
    { id: '1', amountCents: 3000, source: 'Jollibee', category: 'dining', note: 'Lunch', date: '2026-12-08', createdAt: 1 },
    { id: '2', amountCents: 7000, source: 'Puregold', category: 'groceries', date: '2026-12-05', createdAt: 2 },
    { id: '3', amountCents: 2000, source: 'Jollibee', category: 'dining', date: '2026-11-20', createdAt: 3 },
  ];

  const categories = buildCategoryBreakdown(list);
  assert.equal(categories[0].category, 'groceries');
  assert.equal(categories[0].percent, 58);
  assert.equal(categories[1].category, 'dining');
  assert.equal(categories[1].totalCents, 5000);

  const merchants = buildMerchantBreakdown(list, 5);
  assert.equal(merchants[0].source, 'Puregold');
  assert.equal(merchants[1].source, 'Jollibee');
  assert.equal(merchants[1].count, 2);

  assert.equal(filterExpenses(list, { searchQuery: 'lunch' }).length, 1);
  assert.equal(filterExpenses(list, { category: 'dining', monthKey: '2026-12' }).length, 1);
  assert.equal(filterExpenses(list, { merchantQuery: 'jollibee' }).length, 2);
});

test('computeDueRecurringEntries auto-logs due templates once per month', () => {
  const templates: RecurringTemplate[] = [
    {
      id: 't1',
      amountCents: 150000,
      source: 'Internet',
      category: 'bills',
      dayOfMonth: 5,
      autoLog: true,
      createdAt: 1,
    },
    {
      id: 't2',
      amountCents: 200000,
      source: 'Rent',
      category: 'bills',
      dayOfMonth: 15,
      autoLog: true,
      createdAt: 2,
    },
  ];

  const firstRun = computeDueRecurringEntries(templates, '2026-12-08', 1000);
  assert.equal(firstRun.newExpenses.length, 1);
  assert.equal(firstRun.newExpenses[0].source, 'Internet');
  assert.equal(firstRun.newExpenses[0].date, '2026-12-05');
  assert.equal(firstRun.updatedTemplates[0].lastAppliedMonth, '2026-12');

  const secondRun = computeDueRecurringEntries(firstRun.updatedTemplates, '2026-12-09', 2000);
  assert.equal(secondRun.newExpenses.length, 0);
});

test('buildBackupJson and parseBackupPayload round-trip and reject invalid JSON', () => {
  const json = buildBackupJson({
    currencyCode: 'PHP',
    monthlyBudgetCents: 250000,
    expenses: [
      { id: 'e1', amountCents: 1500, source: 'Jollibee', category: 'dining', note: 'Meal', date: '2026-12-08', createdAt: 10 },
    ],
    recurringTemplates: [
      { id: 't1', amountCents: 99900, source: 'PLDT', category: 'bills', autoLog: true, dayOfMonth: 5, createdAt: 5 },
    ],
  });

  const parsed = parseBackupPayload(json);
  assert.equal(parsed.valid, true);
  if (parsed.valid) {
    assert.equal(parsed.backup.currencyCode, 'PHP');
    assert.equal(parsed.backup.monthlyBudgetCents, 250000);
    assert.equal(parsed.backup.expenses.length, 1);
    assert.equal(parsed.backup.recurringTemplates.length, 1);
  }

  assert.equal(parseBackupPayload('{not valid json').valid, false);
  assert.equal(parseBackupPayload('{"foo":"bar"}').valid, false);
});

test('convertToMainCents and convertToTripCents handle trip currency amount edits cleanly', () => {
  // 1,000 JPY (100000 cents) at rate 0.0067 USD per JPY
  const mainCents = convertToMainCents(100000, 0.0067);
  assert.equal(mainCents, 670);

  // Updating trip amount in JPY to 1,500 JPY (150000 cents)
  const updatedMainCents = convertToMainCents(150000, 0.0067);
  assert.equal(updatedMainCents, 1005);
});

