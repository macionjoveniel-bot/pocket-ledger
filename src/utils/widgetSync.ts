import { Capacitor, registerPlugin } from '@capacitor/core';
import type { CurrencyCode } from '../types/expense';

export interface PocketLedgerWidgetPlugin {
  updateWidget(options: {
    monthLabel: string;
    totalCents: number;
    budgetCents: number;
    currencyCode: string;
    count: number;
    safeToSpendCents?: number;
  }): Promise<void>;
}

export interface QuickAddEvent {
  amountCents: number;
}

interface PocketLedgerWidgetLike {
  updateWidget: PocketLedgerWidgetPlugin['updateWidget'];
  addListener: (
    eventName: string,
    listenerFunc: (event: QuickAddEvent) => void,
  ) => Promise<{ remove: () => Promise<void> }>;
  removeAllListeners: () => Promise<void>;
}

const PocketLedgerWidget = registerPlugin<PocketLedgerWidgetPlugin>(
  'PocketLedgerWidget',
) as unknown as PocketLedgerWidgetLike;

export async function syncHomeWidget(options: {
  monthLabel: string;
  totalCents: number;
  budgetCents: number | null;
  currencyCode: CurrencyCode;
  count: number;
  safeToSpendCents?: number;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await PocketLedgerWidget.updateWidget({
      monthLabel: options.monthLabel,
      totalCents: Math.round(options.totalCents),
      budgetCents: options.budgetCents == null ? -1 : Math.round(options.budgetCents),
      currencyCode: options.currencyCode,
      count: options.count,
      safeToSpendCents: options.safeToSpendCents == null ? 0 : Math.round(options.safeToSpendCents),
    });
  } catch {
    // Widget sync is best-effort; ignore on unsupported platforms/web.
  }
}

export function addQuickAddListener(
  listener: (event: QuickAddEvent) => void,
): Promise<{ remove: () => Promise<void> }> {
  return PocketLedgerWidget.addListener('quickAdd', listener);
}
