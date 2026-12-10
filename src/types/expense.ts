export type ExpenseCategory =
  | 'groceries'
  | 'dining'
  | 'transport'
  | 'bills'
  | 'rent'
  | 'shopping'
  | 'health'
  | 'other';

export interface Expense {
  id: string;
  /** Amount in the ledger's main currency */
  amountCents: number;
  /** Store or source where the expense came from */
  source: string;
  /** ISO calendar date YYYY-MM-DD */
  date: string;
  /** Epoch milliseconds when entry was recorded */
  createdAt: number;
  /** Optional spending category */
  category?: ExpenseCategory;
  /** Optional short note */
  note?: string;
  /** Name of the trip this entry belongs to, if entered in a trip tab */
  tripName?: string;
  /** Amount in the trip's local currency before conversion */
  originalAmountCents?: number;
  /** Currency the trip entry was entered in */
  originalCurrencyCode?: CurrencyCode;
  /** Main-currency units per 1 unit of the trip currency at entry time */
  exchangeRate?: number;
}

export interface RecurringTemplate {
  id: string;
  amountCents: number;
  source: string;
  category: ExpenseCategory;
  note?: string;
  /** Optional day of month (1..28) when autoLog is enabled */
  dayOfMonth?: number;
  autoLog?: boolean;
  /** Last YYYY-MM month this template was auto-logged */
  lastAppliedMonth?: string;
  createdAt: number;
}

export interface MonthlyTotal {
  /** YYYY-MM */
  monthKey: string;
  /** e.g. "Dec 2026" */
  label: string;
  /** e.g. "Dec" */
  shortLabel: string;
  totalCents: number;
  count: number;
  isCurrentMonth: boolean;
}

export interface SourceRecommendation {
  source: string;
  count: number;
  lastUsedAt: number;
}

export interface CategorySummary {
  category: ExpenseCategory;
  label: string;
  colorHex: string;
  totalCents: number;
  count: number;
  percent: number;
}

export interface MerchantSummary {
  source: string;
  totalCents: number;
  count: number;
  lastDate: string;
}

export type GraphRange = '6m' | '12m' | 'all';

export type ThemeMode = 'light' | 'dark';

export type CurrencyCode =
  | 'PHP'
  | 'AED'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'SGD'
  | 'AUD'
  | 'CAD'
  | 'INR'
  | 'SAR'
  | 'MYR'
  | 'HKD'
  | 'JPY'
  | 'THB'
  | 'KRW'
  | 'CNY'
  | 'TWD'
  | 'TRY'
  | 'IDR'
  | 'VND'
  | 'CHF'
  | 'NZD'
  | 'ZAR'
  | 'EGP'
  | 'QAR'
  | 'KWD'
  | 'BHD'
  | 'OMR'
  | 'JOD'
  | 'ILS'
  | 'SEK'
  | 'NOK'
  | 'DKK'
  | 'PLN'
  | 'CZK'
  | 'HUF'
  | 'MXN'
  | 'BRL'
  | 'ARS'
  | 'CLP'
  | 'COP'
  | 'PKR'
  | 'BDT'
  | 'LKR'
  | 'NPR'
  | 'BND'
  | 'MOP'
  | 'KHR';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  prefixSpace: boolean;
}

export interface TripConfig {
  /** User-chosen name shown on the tab, e.g. "Japan 2027" */
  name: string;
  /** Currency the trip expenses are entered in */
  currencyCode: CurrencyCode;
  /** Main-currency units per 1 trip-currency unit */
  rate: number;
  /** Main ledger currency at the time the rate was set */
  mainCurrencyCode?: CurrencyCode;
  /** Epoch milliseconds when the trip was created */
  createdAt: number;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  currencyCode: CurrencyCode;
  monthlyBudgetCents: number | null;
  expenses: Expense[];
  recurringTemplates: RecurringTemplate[];
  /** Active trip setup, if any */
  tripConfig?: TripConfig | null;
}
