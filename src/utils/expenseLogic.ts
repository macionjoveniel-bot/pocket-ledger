import type {
  BackupPayload,
  CategorySummary,
  CurrencyCode,
  CurrencyConfig,
  Expense,
  ExpenseCategory,
  GraphRange,
  MerchantSummary,
  MonthlyTotal,
  RecurringTemplate,
  SourceRecommendation,
  TripConfig,
} from '../types/expense';

export const DEFAULT_CURRENCY_CODE: CurrencyCode = 'AED';

export const SUPPORTED_CURRENCIES: readonly CurrencyConfig[] = [
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', prefixSpace: false },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', prefixSpace: true },
  { code: 'USD', symbol: '$', name: 'US Dollar', prefixSpace: false },
  { code: 'EUR', symbol: '€', name: 'Euro', prefixSpace: false },
  { code: 'GBP', symbol: '£', name: 'British Pound', prefixSpace: false },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', prefixSpace: false },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', prefixSpace: false },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', prefixSpace: false },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', prefixSpace: false },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', prefixSpace: true },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', prefixSpace: true },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', prefixSpace: false },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', prefixSpace: false },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', prefixSpace: false },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', prefixSpace: false },
  { code: 'CNY', symbol: 'CN¥', name: 'Chinese Yuan', prefixSpace: false },
  { code: 'TWD', symbol: 'NT$', name: 'New Taiwan Dollar', prefixSpace: false },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', prefixSpace: false },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', prefixSpace: true },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', prefixSpace: false },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', prefixSpace: true },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', prefixSpace: false },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', prefixSpace: false },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', prefixSpace: false },
  { code: 'QAR', symbol: 'QAR', name: 'Qatari Riyal', prefixSpace: true },
  { code: 'KWD', symbol: 'KWD', name: 'Kuwaiti Dinar', prefixSpace: true },
  { code: 'BHD', symbol: 'BHD', name: 'Bahraini Dinar', prefixSpace: true },
  { code: 'OMR', symbol: 'OMR', name: 'Omani Rial', prefixSpace: true },
  { code: 'JOD', symbol: 'JOD', name: 'Jordanian Dinar', prefixSpace: true },
  { code: 'ILS', symbol: '₪', name: 'Israeli Shekel', prefixSpace: false },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', prefixSpace: true },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', prefixSpace: true },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', prefixSpace: true },
  { code: 'PLN', symbol: 'PLN', name: 'Polish Zloty', prefixSpace: true },
  { code: 'CZK', symbol: 'CZK', name: 'Czech Koruna', prefixSpace: true },
  { code: 'HUF', symbol: 'HUF', name: 'Hungarian Forint', prefixSpace: true },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', prefixSpace: false },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', prefixSpace: false },
  { code: 'ARS', symbol: 'AR$', name: 'Argentine Peso', prefixSpace: false },
  { code: 'CLP', symbol: 'CL$', name: 'Chilean Peso', prefixSpace: false },
  { code: 'COP', symbol: 'CO$', name: 'Colombian Peso', prefixSpace: false },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', prefixSpace: false },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', prefixSpace: false },
  { code: 'LKR', symbol: 'Rs', name: 'Sri Lankan Rupee', prefixSpace: false },
  { code: 'NPR', symbol: 'Rs', name: 'Nepalese Rupee', prefixSpace: false },
  { code: 'BND', symbol: 'B$', name: 'Brunei Dollar', prefixSpace: false },
  { code: 'MOP', symbol: 'MOP$', name: 'Macanese Pataca', prefixSpace: false },
  { code: 'KHR', symbol: '៛', name: 'Cambodian Riel', prefixSpace: false },
];

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  colorHex: string;
}

export const EXPENSE_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'groceries', label: 'Groceries', colorHex: '#146C43' },
  { id: 'dining', label: 'Dining', colorHex: '#D97706' },
  { id: 'transport', label: 'Transport', colorHex: '#0284C7' },
  { id: 'bills', label: 'Bills', colorHex: '#7C3AED' },
  { id: 'rent', label: 'Rent', colorHex: '#0F766E' },
  { id: 'shopping', label: 'Shopping', colorHex: '#DB2777' },
  { id: 'health', label: 'Health', colorHex: '#DC2626' },
  { id: 'other', label: 'Other', colorHex: '#5C6158' },
];

const CATEGORY_BY_ID = new Map<ExpenseCategory, CategoryMeta>(
  EXPENSE_CATEGORIES.map((c) => [c.id, c]),
);

const CURRENCY_BY_CODE = new Map<CurrencyCode, CurrencyConfig>(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c]),
);

export function isSupportedCurrencyCode(code: unknown): code is CurrencyCode {
  return typeof code === 'string' && CURRENCY_BY_CODE.has(code as CurrencyCode);
}

export function getCurrencyConfig(code: CurrencyCode = DEFAULT_CURRENCY_CODE): CurrencyConfig {
  return CURRENCY_BY_CODE.get(code) ?? CURRENCY_BY_CODE.get(DEFAULT_CURRENCY_CODE)!;
}

const MAX_TRIP_RATE = 100_000;
const MAX_TRIP_NAME_LENGTH = 40;

export function isValidTripRate(rate: unknown): rate is number {
  return (
    typeof rate === 'number' &&
    Number.isFinite(rate) &&
    rate > 0 &&
    rate <= MAX_TRIP_RATE
  );
}

export function normalizeTripName(rawName: unknown): string {
  if (typeof rawName !== 'string') return '';
  return rawName.trim().replace(/\s+/g, ' ').slice(0, MAX_TRIP_NAME_LENGTH);
}

export function sanitizeTripConfig(value: unknown): TripConfig | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<TripConfig>;
  const name = normalizeTripName(raw.name);
  if (!name) return null;
  if (!isSupportedCurrencyCode(raw.currencyCode)) return null;
  if (!isValidTripRate(raw.rate)) return null;
  return {
    name,
    currencyCode: raw.currencyCode,
    rate: raw.rate,
    mainCurrencyCode: isSupportedCurrencyCode(raw.mainCurrencyCode)
      ? raw.mainCurrencyCode
      : undefined,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
}

/** Convert an amount entered in the trip currency into the main currency. */
export function convertToMainCents(originalCents: number, rate: number): number {
  return Math.round(originalCents * rate);
}

/** Keep only complete trip metadata; drop partial/invalid values. */
export function sanitizeExpenseTripFields(
  item: Partial<Expense>,
): Pick<
  Expense,
  'tripName' | 'originalAmountCents' | 'originalCurrencyCode' | 'exchangeRate'
> {
  const tripName = normalizeTripName(item.tripName);
  const originalCurrencyCode = isSupportedCurrencyCode(item.originalCurrencyCode)
    ? item.originalCurrencyCode
    : undefined;
  const originalAmountCents =
    typeof item.originalAmountCents === 'number' &&
    Number.isFinite(item.originalAmountCents) &&
    item.originalAmountCents > 0
      ? Math.round(item.originalAmountCents)
      : undefined;
  const exchangeRate = isValidTripRate(item.exchangeRate) ? item.exchangeRate : undefined;

  if (!tripName || !originalCurrencyCode || !originalAmountCents || !exchangeRate) {
    return {};
  }

  return { tripName, originalAmountCents, originalCurrencyCode, exchangeRate };
}

/** Convert a main-currency amount back into the trip currency. */
export function convertToTripCents(mainCents: number, rate: number): number {
  return rate > 0 ? Math.round(mainCents / rate) : 0;
}

/** Show an exchange rate without noise: 0.0254, 3.67, 152 */
export function formatExchangeRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '—';
  if (rate >= 100) return rate.toFixed(2).replace(/\.?0+$/, '');
  if (rate >= 1) return rate.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return rate.toPrecision(4).replace(/0+$/, '').replace(/\.$/, '');
}

export function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return typeof value === 'string' && CATEGORY_BY_ID.has(value as ExpenseCategory);
}

export function getCategoryMeta(category?: ExpenseCategory): CategoryMeta {
  return CATEGORY_BY_ID.get(category ?? 'other') ?? CATEGORY_BY_ID.get('other')!;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const decimalFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Default cap for most currencies (999,999.99).
const MAX_AMOUNT_CENTS = 99_999_999;
// Generous cap for high-denomination currencies (999,999,999.99).
const MAX_AMOUNT_CENTS_HIGH = 99_999_999_999;
const HIGH_DENOMINATION_CURRENCIES = new Set<CurrencyCode>([
  'JPY',
  'KRW',
  'IDR',
  'VND',
  'CLP',
  'COP',
  'HUF',
]);
const MAX_NOTE_LENGTH = 120;

export function capitalizeFirstLetter(rawInput: string): string {
  if (!rawInput) return '';
  const match = rawInput.match(/^(\s*)([a-zA-Z\u00C0-\u024F])([\s\S]*)$/);
  if (!match) {
    return rawInput;
  }
  const [, leadingSpace, firstChar, rest] = match;
  return `${leadingSpace}${firstChar.toUpperCase()}${rest}`;
}

export function normalizeExpenseSource(rawInput: string): string {
  const trimmed = rawInput.trim().replace(/\s+/g, ' ');
  return capitalizeFirstLetter(trimmed);
}

export function normalizeExpenseNote(rawInput: string): string {
  return rawInput.trim().replace(/\s+/g, ' ').slice(0, MAX_NOTE_LENGTH);
}

export function inferCategoryFromSource(
  rawSource: string,
  expenses: Expense[] = [],
): ExpenseCategory {
  const normalized = rawSource.trim().toLowerCase();
  if (!normalized) return 'other';

  // Prefer the most recent explicit category used for this exact store in history
  for (const item of sortExpensesDescending(expenses)) {
    if (item.source.trim().toLowerCase() === normalized && isExpenseCategory(item.category)) {
      return item.category;
    }
  }

  if (
    /(carrefour|spinneys|lulu|supermarket|grocery|groceries|puregold|savemore|robinsons|walmart|aldi|waitrose|choithrams|viva|market)/.test(
      normalized,
    )
  ) {
    return 'groceries';
  }
  if (
    /(talabat|deliveroo|foodpanda|grabfood|jollibee|mcdonald|starbucks|cafe|coffee|restaurant|dining|bistro|pizza|bakery|kfc|mang inasal)/.test(
      normalized,
    )
  ) {
    return 'dining';
  }
  if (
    /(adnoc|enoc|emarat|petron|shell|caltex|careem|uber|grab|salik|rta|taxi|fuel|gas|parking|mrt|lrt|bus|train|flight|airline)/.test(
      normalized,
    )
  ) {
    return 'transport';
  }
  if (
    /(rent|lease|landlord|mortgage|housing|apartment|condo)/.test(
      normalized,
    )
  ) {
    return 'rent';
  }
  if (
    /(dewa|etisalat|du\b|meralco|maynilad|manila water|pldt|globe|converge|electric|water|internet|wifi|utility|bill|netflix|spotify|icloud)/.test(
      normalized,
    )
  ) {
    return 'bills';
  }
  if (
    /(pharmacy|mercury drug|watsons|aster|clinic|hospital|dental|doctor|med|health|gym|fitness)/.test(
      normalized,
    )
  ) {
    return 'health';
  }
  if (
    /(amazon|noon|lazada|shopee|uniqlo|zara|ikea|mall|apple|electronics|store|shop)/.test(
      normalized,
    )
  ) {
    return 'shopping';
  }

  return 'other';
}

export function parseAmountToCents(
  rawInput: string,
  currencyCode: CurrencyCode = DEFAULT_CURRENCY_CODE,
): { valid: true; cents: number } | { valid: false; error: string } {
  // Keep only digits, decimal points, and a leading minus sign so pasted
  // values like "¥1,280", "AED 12.50", or "12.50 THB" still parse.
  const normalized = rawInput.trim().replace(/[^\d.-]/g, '');

  const zeroFormatted = formatCurrencyFromCents(0, currencyCode);
  const maxCents = HIGH_DENOMINATION_CURRENCIES.has(currencyCode)
    ? MAX_AMOUNT_CENTS_HIGH
    : MAX_AMOUNT_CENTS;
  const maxFormatted = formatCurrencyFromCents(maxCents, currencyCode);

  if (!normalized) {
    return { valid: false, error: 'Enter an amount.' };
  }

  if (normalized.startsWith('-')) {
    return { valid: false, error: `Amount must be greater than ${zeroFormatted}.` };
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { valid: false, error: 'Enter a valid amount (e.g. 24.50).' };
  }

  const parts = normalized.split('.');
  if (parts[1] && parts[1].length > 2) {
    return { valid: false, error: 'Use up to 2 decimal places.' };
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { valid: false, error: `Amount must be greater than ${zeroFormatted}.` };
  }

  const cents = Math.round(parsed * 100);
  if (cents <= 0) {
    return { valid: false, error: `Amount must be greater than ${zeroFormatted}.` };
  }
  if (cents > maxCents) {
    return { valid: false, error: `Amount cannot exceed ${maxFormatted}.` };
  }

  return { valid: true, cents };
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function validateExpenseInput(
  amountInput: string,
  sourceInput: string,
  dateInput: string,
  currencyCode: CurrencyCode = DEFAULT_CURRENCY_CODE,
):
  | { valid: true; amountCents: number; source: string; date: string }
  | { valid: false; errors: { amount?: string; source?: string; date?: string } } {
  const amountResult = parseAmountToCents(amountInput, currencyCode);
  const normalizedSource = normalizeExpenseSource(sourceInput);
  const sourceValid = normalizedSource.length > 0;
  const trimmedDate = dateInput.trim();
  const dateValid = isValidIsoDate(trimmedDate);

  if (amountResult.valid && sourceValid && dateValid) {
    return {
      valid: true,
      amountCents: amountResult.cents,
      source: normalizedSource,
      date: trimmedDate,
    };
  }

  return {
    valid: false,
    errors: {
      ...(amountResult.valid ? {} : { amount: amountResult.error }),
      ...(sourceValid
        ? {}
        : { source: 'Enter a store or merchant name.' }),
      ...(dateValid ? {} : { date: 'Choose a valid calendar date.' }),
    },
  };
}

export function getSourceRecommendations(
  expenses: Expense[],
  query: string,
  limit = 6,
): SourceRecommendation[] {
  const grouped = new Map<
    string,
    { source: string; count: number; lastDate: string; lastCreatedAt: number }
  >();

  for (const item of expenses) {
    const clean = normalizeExpenseSource(item.source || '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        source: clean,
        count: 1,
        lastDate: item.date,
        lastCreatedAt: item.createdAt,
      });
    } else {
      existing.count += 1;
      if (
        item.date > existing.lastDate ||
        (item.date === existing.lastDate && item.createdAt > existing.lastCreatedAt)
      ) {
        existing.source = clean;
        existing.lastDate = item.date;
        existing.lastCreatedAt = item.createdAt;
      }
    }
  }

  const trimmedQuery = query.trim().toLowerCase();
  const items = Array.from(grouped.values()).filter((entry) => {
    if (!trimmedQuery) return true;
    const lower = entry.source.toLowerCase();
    return lower.includes(trimmedQuery) && lower !== trimmedQuery;
  });

  items.sort((a, b) => {
    if (trimmedQuery) {
      const aPrefix = a.source.toLowerCase().startsWith(trimmedQuery) ? 1 : 0;
      const bPrefix = b.source.toLowerCase().startsWith(trimmedQuery) ? 1 : 0;
      if (aPrefix !== bPrefix) {
        return bPrefix - aPrefix;
      }
    }
    if (a.count !== b.count) {
      return b.count - a.count;
    }
    if (a.lastDate !== b.lastDate) {
      return a.lastDate > b.lastDate ? -1 : 1;
    }
    return b.lastCreatedAt - a.lastCreatedAt;
  });

  return items.slice(0, limit).map((entry) => ({
    source: entry.source,
    count: entry.count,
    lastUsedAt: entry.lastCreatedAt,
  }));
}

export function getLocalTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  const nextYear = shifted.getUTCFullYear();
  const nextMonth = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

export function formatDecimalFromCents(cents: number): string {
  return decimalFormatter.format(cents / 100);
}

export function formatCurrencyFromCents(
  cents: number,
  currencyCode: CurrencyCode = DEFAULT_CURRENCY_CODE,
): string {
  const currency = getCurrencyConfig(currencyCode);
  const formatted = formatDecimalFromCents(cents);
  return currency.prefixSpace ? `${currency.symbol} ${formatted}` : `${currency.symbol}${formatted}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!isValidIsoDate(dateStr)) {
    return dateStr;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const monthName = SHORT_MONTHS[Number(monthStr) - 1] ?? monthStr;
  const dayNum = Number(dayStr);
  return `${monthName} ${dayNum}, ${yearStr}`;
}

export function formatMonthHeading(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIndex = Number(monthStr) - 1;
  const monthName = FULL_MONTHS[monthIndex] ?? monthStr;
  return `${monthName} ${yearStr}`;
}

export function formatShortMonthLabel(monthKey: string): string {
  const [, monthStr] = monthKey.split('-');
  const monthIndex = Number(monthStr) - 1;
  return SHORT_MONTHS[monthIndex] ?? monthStr;
}

export function formatMonthYearShort(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIndex = Number(monthStr) - 1;
  const shortMonth = SHORT_MONTHS[monthIndex] ?? monthStr;
  return `${shortMonth} ${yearStr}`;
}

export function sortExpensesDescending(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date > b.date ? -1 : 1;
    }
    if (a.createdAt !== b.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
  });
}

export function getMonthlyTotalCents(
  expenses: Expense[],
  monthKey: string,
): { totalCents: number; count: number } {
  let totalCents = 0;
  let count = 0;
  for (const item of expenses) {
    if (getMonthKey(item.date) === monthKey) {
      totalCents += item.amountCents;
      count += 1;
    }
  }
  return { totalCents, count };
}

export function computeMonthDelta(
  currentCents: number,
  previousCents: number,
): { diffCents: number; direction: 'up' | 'down' | 'same' } {
  const diffCents = currentCents - previousCents;
  if (diffCents > 0) {
    return { diffCents, direction: 'up' };
  }
  if (diffCents < 0) {
    return { diffCents: Math.abs(diffCents), direction: 'down' };
  }
  return { diffCents: 0, direction: 'same' };
}

export interface BudgetStatus {
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
  overageCents: number;
  percentUsed: number;
  isOverBudget: boolean;
  isWarning: boolean;
  daysLeftInMonth: number;
  /** Alias kept for the home widget and card copy: how much is safe to spend today. */
  safeToSpendCents: number;
  dailyAllowanceCents: number;
}

export function computeBudgetStatus(
  spentCents: number,
  budgetCents: number | null,
  todayIso: string,
): BudgetStatus | null {
  if (!budgetCents || budgetCents <= 0) {
    return null;
  }

  const [yearStr, monthStr, dayStr] = todayIso.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const daysLeftInMonth = Math.max(1, daysInMonth - day + 1);

  const rawRemaining = budgetCents - spentCents;
  const isOverBudget = rawRemaining < 0;
  const remainingCents = Math.max(0, rawRemaining);
  const overageCents = isOverBudget ? Math.abs(rawRemaining) : 0;
  const percentUsed = Math.round((spentCents / budgetCents) * 100);
  const isWarning = !isOverBudget && percentUsed >= 80;
  const dailyAllowanceCents = isOverBudget ? 0 : Math.floor(remainingCents / daysLeftInMonth);

  return {
    budgetCents,
    spentCents,
    remainingCents,
    overageCents,
    percentUsed,
    isOverBudget,
    isWarning,
    daysLeftInMonth,
    safeToSpendCents: dailyAllowanceCents,
    dailyAllowanceCents,
  };
}

export function buildMonthlySummary(
  expenses: Expense[],
  currentMonthKey: string,
  range: GraphRange,
): MonthlyTotal[] {
  const totalsByMonth = new Map<string, { totalCents: number; count: number }>();

  for (const item of expenses) {
    const key = getMonthKey(item.date);
    const existing = totalsByMonth.get(key);
    if (existing) {
      existing.totalCents += item.amountCents;
      existing.count += 1;
    } else {
      totalsByMonth.set(key, { totalCents: item.amountCents, count: 1 });
    }
  }

  const keys: string[] = [];

  if (range === 'all') {
    const allMonthKeys = Array.from(totalsByMonth.keys());
    if (!allMonthKeys.includes(currentMonthKey)) {
      allMonthKeys.push(currentMonthKey);
    }
    allMonthKeys.sort();
    const earliest = allMonthKeys[0] ?? currentMonthKey;
    const latest =
      allMonthKeys[allMonthKeys.length - 1] > currentMonthKey
        ? allMonthKeys[allMonthKeys.length - 1]
        : currentMonthKey;

    let cursor = earliest;
    for (let i = 0; i < 36; i++) {
      keys.push(cursor);
      if (cursor >= latest) {
        break;
      }
      cursor = shiftMonthKey(cursor, 1);
    }
  } else {
    const count = range === '12m' ? 12 : 6;
    for (let offset = count - 1; offset >= 0; offset--) {
      keys.push(shiftMonthKey(currentMonthKey, -offset));
    }
  }

  return keys.map((monthKey) => {
    const stats = totalsByMonth.get(monthKey);
    return {
      monthKey,
      label: formatMonthYearShort(monthKey),
      shortLabel: formatShortMonthLabel(monthKey),
      totalCents: stats?.totalCents ?? 0,
      count: stats?.count ?? 0,
      isCurrentMonth: monthKey === currentMonthKey,
    };
  });
}

export function buildCategoryBreakdown(expenses: Expense[]): CategorySummary[] {
  const totals = new Map<ExpenseCategory, { totalCents: number; count: number }>();
  let grandTotal = 0;

  for (const item of expenses) {
    const cat = isExpenseCategory(item.category) ? item.category : 'other';
    grandTotal += item.amountCents;
    const current = totals.get(cat);
    if (current) {
      current.totalCents += item.amountCents;
      current.count += 1;
    } else {
      totals.set(cat, { totalCents: item.amountCents, count: 1 });
    }
  }

  const result: CategorySummary[] = [];
  for (const [category, stats] of totals.entries()) {
    const meta = getCategoryMeta(category);
    result.push({
      category,
      label: meta.label,
      colorHex: meta.colorHex,
      totalCents: stats.totalCents,
      count: stats.count,
      percent: grandTotal > 0 ? Math.round((stats.totalCents / grandTotal) * 100) : 0,
    });
  }

  result.sort((a, b) => b.totalCents - a.totalCents);
  return result;
}

export function buildMerchantBreakdown(
  expenses: Expense[],
  limit = 10,
): MerchantSummary[] {
  const byMerchant = new Map<
    string,
    { source: string; totalCents: number; count: number; lastDate: string }
  >();

  for (const item of expenses) {
    const label = normalizeExpenseSource(item.source || '') || 'General expense';
    const key = label.toLowerCase();
    const existing = byMerchant.get(key);
    if (!existing) {
      byMerchant.set(key, {
        source: label,
        totalCents: item.amountCents,
        count: 1,
        lastDate: item.date,
      });
    } else {
      existing.totalCents += item.amountCents;
      existing.count += 1;
      if (item.date > existing.lastDate) {
        existing.lastDate = item.date;
        existing.source = label;
      }
    }
  }

  return Array.from(byMerchant.values())
    .sort((a, b) => {
      if (b.totalCents !== a.totalCents) return b.totalCents - a.totalCents;
      return b.count - a.count;
    })
    .slice(0, limit);
}

export interface ExpenseFilterOptions {
  monthKey?: string | null;
  searchQuery?: string;
  category?: ExpenseCategory | 'all';
  merchantQuery?: string | null;
}

export function filterExpenses(
  expenses: Expense[],
  opts: ExpenseFilterOptions,
): Expense[] {
  const search = (opts.searchQuery ?? '').trim().toLowerCase();
  const merchantFilter = (opts.merchantQuery ?? '').trim().toLowerCase();

  return expenses.filter((item) => {
    if (opts.monthKey && getMonthKey(item.date) !== opts.monthKey) {
      return false;
    }
    if (opts.category && opts.category !== 'all') {
      const itemCategory = isExpenseCategory(item.category) ? item.category : 'other';
      if (itemCategory !== opts.category) {
        return false;
      }
    }
    if (merchantFilter) {
      const itemMerchant = (item.source || 'General expense').trim().toLowerCase();
      if (itemMerchant !== merchantFilter) {
        return false;
      }
    }
    if (search) {
      const catLabel = getCategoryMeta(item.category).label.toLowerCase();
      const haystack = `${item.source} ${item.note ?? ''} ${catLabel}`.toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }
    return true;
  });
}

export interface MonthExpenseGroup {
  monthKey: string;
  heading: string;
  totalCents: number;
  entries: Expense[];
}

export function groupExpensesByMonth(expenses: Expense[]): MonthExpenseGroup[] {
  const groups: MonthExpenseGroup[] = [];
  const indexByMonth = new Map<string, number>();

  for (const expense of sortExpensesDescending(expenses)) {
    const monthKey = getMonthKey(expense.date);
    const existingIdx = indexByMonth.get(monthKey);
    if (existingIdx === undefined) {
      indexByMonth.set(monthKey, groups.length);
      groups.push({
        monthKey,
        heading: formatMonthHeading(monthKey),
        totalCents: expense.amountCents,
        entries: [expense],
      });
    } else {
      groups[existingIdx].totalCents += expense.amountCents;
      groups[existingIdx].entries.push(expense);
    }
  }

  return groups;
}

export function buildExpensesCsv(
  expenses: Expense[],
  currencyCode: CurrencyCode = DEFAULT_CURRENCY_CODE,
): string {
  const header = `Date,Store or Merchant,Category,Amount (${currencyCode}),Note`;
  const rows = sortExpensesDescending(expenses).map((item) => {
    const escapedSource = `"${(item.source || 'General expense').replace(/"/g, '""')}"`;
    const categoryLabel = getCategoryMeta(item.category).label;
    const amount = (item.amountCents / 100).toFixed(2);
    const escapedNote = `"${(item.note || '').replace(/"/g, '""')}"`;
    return `${item.date},${escapedSource},${categoryLabel},${amount},${escapedNote}`;
  });
  return [header, ...rows].join('\n');
}

export function computeDueRecurringEntries(
  templates: RecurringTemplate[],
  todayIso: string,
  nowMs: number = Date.now(),
): {
  newExpenses: Expense[];
  updatedTemplates: RecurringTemplate[];
} {
  const currentMonthKey = getMonthKey(todayIso);
  const currentDay = Number(todayIso.slice(8, 10));
  const newExpenses: Expense[] = [];
  let changed = false;

  const updatedTemplates = templates.map((tpl, idx) => {
    if (!tpl.autoLog) return tpl;
    const dueDay = Math.max(1, Math.min(28, tpl.dayOfMonth ?? 1));
    if (currentDay < dueDay || tpl.lastAppliedMonth === currentMonthKey) {
      return tpl;
    }

    changed = true;
    const date = `${currentMonthKey}-${String(dueDay).padStart(2, '0')}`;
    newExpenses.push({
      id: `rec-${tpl.id}-${currentMonthKey}`,
      amountCents: tpl.amountCents,
      source: tpl.source,
      category: tpl.category,
      note: tpl.note,
      date,
      createdAt: nowMs + idx,
    });

    return {
      ...tpl,
      lastAppliedMonth: currentMonthKey,
    };
  });

  return {
    newExpenses,
    updatedTemplates: changed ? updatedTemplates : templates,
  };
}

export function buildBackupJson(
  payload: Omit<BackupPayload, 'version' | 'exportedAt'>,
): string {
  const full: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    currencyCode: payload.currencyCode,
    monthlyBudgetCents: payload.monthlyBudgetCents,
    expenses: sortExpensesDescending(payload.expenses),
    recurringTemplates: payload.recurringTemplates,
    tripConfig: payload.tripConfig ?? null,
  };
  return JSON.stringify(full, null, 2);
}

export function parseBackupPayload(
  rawJson: string,
): { valid: true; backup: BackupPayload } | { valid: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Selected file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Invalid backup format.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.expenses)) {
    return { valid: false, error: 'Backup file does not contain an expenses list.' };
  }

  const sanitizedExpenses: Expense[] = [];
  for (const raw of obj.expenses) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<Expense>;
    if (
      typeof item.id !== 'string' ||
      typeof item.amountCents !== 'number' ||
      !Number.isFinite(item.amountCents) ||
      item.amountCents <= 0 ||
      typeof item.date !== 'string' ||
      !isValidIsoDate(item.date)
    ) {
      continue;
    }
    const cleanSource = normalizeExpenseSource(typeof item.source === 'string' ? item.source : '');
    if (!cleanSource) continue;

    sanitizedExpenses.push({
      id: item.id,
      amountCents: Math.round(item.amountCents),
      source: cleanSource,
      date: item.date,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      category: isExpenseCategory(item.category)
        ? item.category
        : inferCategoryFromSource(cleanSource),
      note: typeof item.note === 'string' ? normalizeExpenseNote(item.note) || undefined : undefined,
      ...sanitizeExpenseTripFields(item),
    });
  }

  const sanitizedTemplates: RecurringTemplate[] = [];
  if (Array.isArray(obj.recurringTemplates)) {
    for (const raw of obj.recurringTemplates) {
      if (!raw || typeof raw !== 'object') continue;
      const tpl = raw as Partial<RecurringTemplate>;
      if (
        typeof tpl.id !== 'string' ||
        typeof tpl.amountCents !== 'number' ||
        !Number.isFinite(tpl.amountCents) ||
        tpl.amountCents <= 0 ||
        typeof tpl.source !== 'string'
      ) {
        continue;
      }
      const cleanSource = normalizeExpenseSource(tpl.source);
      if (!cleanSource) continue;
      sanitizedTemplates.push({
        id: tpl.id,
        amountCents: Math.round(tpl.amountCents),
        source: cleanSource,
        category: isExpenseCategory(tpl.category) ? tpl.category : 'other',
        note: typeof tpl.note === 'string' ? normalizeExpenseNote(tpl.note) || undefined : undefined,
        dayOfMonth:
          typeof tpl.dayOfMonth === 'number'
            ? Math.max(1, Math.min(28, Math.round(tpl.dayOfMonth)))
            : undefined,
        autoLog: Boolean(tpl.autoLog),
        lastAppliedMonth:
          typeof tpl.lastAppliedMonth === 'string' ? tpl.lastAppliedMonth : undefined,
        createdAt: typeof tpl.createdAt === 'number' ? tpl.createdAt : Date.now(),
      });
    }
  }

  const currencyCode = isSupportedCurrencyCode(obj.currencyCode)
    ? obj.currencyCode
    : DEFAULT_CURRENCY_CODE;
  const monthlyBudgetCents =
    typeof obj.monthlyBudgetCents === 'number' &&
    Number.isFinite(obj.monthlyBudgetCents) &&
    obj.monthlyBudgetCents > 0
      ? Math.round(obj.monthlyBudgetCents)
      : null;

  const tripConfig = sanitizeTripConfig(obj.tripConfig);

  return {
    valid: true,
    backup: {
      version: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      currencyCode,
      monthlyBudgetCents,
      expenses: sortExpensesDescending(sanitizedExpenses),
      recurringTemplates: sanitizedTemplates,
      tripConfig,
    },
  };
}

export function getSeedExpenses(now: Date = new Date()): Expense[] {
  const currentMonthKey = getLocalTodayIso(now).slice(0, 7);
  const currentDay = Math.min(now.getDate(), 28);

  const makeDate = (monthOffset: number, preferredDay: number): string => {
    const mKey = shiftMonthKey(currentMonthKey, monthOffset);
    const [y, m] = mKey.split('-').map(Number);
    const maxDayInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const safeDay =
      monthOffset === 0
        ? Math.max(1, Math.min(preferredDay, currentDay))
        : Math.max(1, Math.min(preferredDay, maxDayInMonth));
    return `${mKey}-${String(safeDay).padStart(2, '0')}`;
  };

  const baseTime = now.getTime();

  const samples: Array<{
    id: string;
    amountCents: number;
    source: string;
    category: ExpenseCategory;
    note?: string;
    monthOffset: number;
    day: number;
    order: number;
  }> = [
    { id: 'seed-1', amountCents: 14250, source: 'Carrefour', category: 'groceries', note: 'Weekly groceries', monthOffset: 0, day: Math.max(1, currentDay - 1), order: 1 },
    { id: 'seed-2', amountCents: 6800, source: 'Talabat', category: 'dining', note: 'Lunch order', monthOffset: 0, day: Math.max(1, currentDay - 3), order: 2 },
    { id: 'seed-3', amountCents: 12000, source: 'ADNOC', category: 'transport', note: 'Full tank', monthOffset: 0, day: 2, order: 3 },
    { id: 'seed-4', amountCents: 9540, source: 'Carrefour', category: 'groceries', monthOffset: -1, day: 24, order: 4 },
    { id: 'seed-5', amountCents: 28500, source: 'DEWA', category: 'bills', note: 'Monthly utility', monthOffset: -1, day: 14, order: 5 },
    { id: 'seed-6', amountCents: 5400, source: 'Careem', category: 'transport', monthOffset: -1, day: 5, order: 6 },
    { id: 'seed-7', amountCents: 16400, source: 'Spinneys', category: 'groceries', monthOffset: -2, day: 19, order: 7 },
    { id: 'seed-8', amountCents: 11000, source: 'ADNOC', category: 'transport', monthOffset: -2, day: 8, order: 8 },
    { id: 'seed-9', amountCents: 34200, source: 'Carrefour', category: 'groceries', monthOffset: -3, day: 21, order: 9 },
    { id: 'seed-10', amountCents: 7250, source: 'Talabat', category: 'dining', monthOffset: -3, day: 9, order: 10 },
    { id: 'seed-11', amountCents: 19800, source: 'Lulu Hypermarket', category: 'groceries', monthOffset: -4, day: 17, order: 11 },
    { id: 'seed-12', amountCents: 8400, source: 'Salik', category: 'transport', monthOffset: -5, day: 12, order: 12 },
  ];

  return sortExpensesDescending(
    samples.map((s) => ({
      id: s.id,
      amountCents: s.amountCents,
      source: s.source,
      category: s.category,
      note: s.note,
      date: makeDate(s.monthOffset, s.day),
      createdAt: baseTime - s.order * 60_000,
    })),
  );
}
