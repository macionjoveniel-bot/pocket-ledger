import type { CurrencyCode, Expense } from './expense';

export interface SharedSnapshot {
  code: string;
  deviceName: string;
  currencyCode: CurrencyCode;
  monthlyBudgetCents: number | null;
  expenses: Expense[];
  updatedAt: number;
}

export interface WatchedDevice {
  code: string;
  label: string;
  addedAt: number;
}
