import React, { useMemo, useState } from 'react';
import type {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  GraphRange,
  MonthlyTotal,
} from '../types/expense';
import {
  buildCategoryBreakdown,
  buildMerchantBreakdown,
  formatCurrencyFromCents,
  formatDisplayDate,
  formatMonthHeading,
} from '../utils/expenseLogic';

interface MonthlySummaryGraphProps {
  expenses: Expense[];
  months: MonthlyTotal[];
  range: GraphRange;
  currencyCode: CurrencyCode;
  onRangeChange: (range: GraphRange) => void;
  selectedMonthKey: string | null;
  onSelectMonth: (monthKey: string | null) => void;
  selectedCategory: ExpenseCategory | 'all';
  onSelectCategory: (category: ExpenseCategory | 'all') => void;
  selectedMerchant: string | null;
  onSelectMerchant: (merchant: string | null) => void;
}

type SummaryTab = 'trend' | 'categories' | 'merchants';

function formatCompactAmount(cents: number): string {
  if (cents === 0) return '—';
  const amount = cents / 100;
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${Math.round(amount)}`;
}

export const MonthlySummaryGraph: React.FC<MonthlySummaryGraphProps> = ({
  expenses,
  months,
  range,
  currencyCode,
  onRangeChange,
  selectedMonthKey,
  onSelectMonth,
  selectedCategory,
  onSelectCategory,
  selectedMerchant,
  onSelectMerchant,
}) => {
  const [activeTab, setActiveTab] = useState<SummaryTab>('trend');
  const maxCents = Math.max(...months.map((m) => m.totalCents), 1);

  const focusedMonth =
    months.find((m) => m.monthKey === selectedMonthKey) ??
    months.find((m) => m.isCurrentMonth) ??
    months[months.length - 1];

  const scopedExpenses = useMemo(() => {
    if (!selectedMonthKey) return expenses;
    return expenses.filter((item) => item.date.slice(0, 7) === selectedMonthKey);
  }, [expenses, selectedMonthKey]);

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(scopedExpenses),
    [scopedExpenses],
  );
  const merchantBreakdown = useMemo(
    () => buildMerchantBreakdown(scopedExpenses, 8),
    [scopedExpenses],
  );

  const maxCategoryCents = Math.max(...categoryBreakdown.map((c) => c.totalCents), 1);
  const maxMerchantCents = Math.max(...merchantBreakdown.map((m) => m.totalCents), 1);

  return (
    <section
      id="section-graph"
      aria-labelledby="monthly-summary-heading"
      className="scroll-mt-18 rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="monthly-summary-heading"
            className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
          >
            Spending Summary
          </h2>
          {focusedMonth && (
            <p className="mt-1 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              <span className="font-medium text-[#181A17] dark:text-[#F2F4F0]">
                {selectedMonthKey ? formatMonthHeading(selectedMonthKey) : 'All months'}
              </span>
              {activeTab === 'trend' && (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-medium text-[#181A17] dark:text-[#F2F4F0]">
                    {formatMonthHeading(focusedMonth.monthKey)}
                  </span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-mono font-medium tabular-nums text-[#181A17] dark:text-[#F2F4F0]">
                    {formatCurrencyFromCents(focusedMonth.totalCents, currencyCode)}
                  </span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="tabular-nums">
                    {focusedMonth.count} {focusedMonth.count === 1 ? 'entry' : 'entries'}
                  </span>
                </>
              )}
              {selectedMonthKey && (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <button
                    type="button"
                    onClick={() => onSelectMonth(null)}
                    className="font-medium text-[#146C43] underline-offset-2 hover:underline dark:text-[#4ADE80]"
                  >
                    Clear month
                  </button>
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Summary view"
            className="inline-flex items-center gap-1 rounded-lg bg-[#F0F2EE] p-1 dark:bg-[#232823]"
          >
            {(
              [
                { id: 'trend', label: 'Trend' },
                { id: 'categories', label: 'Categories' },
                { id: 'merchants', label: 'Stores' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#181A17] shadow-xs dark:bg-[#141714] dark:text-[#F2F4F0]'
                      : 'text-[#5C6158] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'trend' && (
            <div
              role="group"
              aria-label="Summary graph timeframe"
              className="inline-flex items-center gap-1 rounded-lg bg-[#F0F2EE] p-1 dark:bg-[#232823]"
            >
              {(
                [
                  { value: '6m', label: '6M' },
                  { value: '12m', label: '12M' },
                  { value: 'all', label: 'All' },
                ] as const
              ).map((option) => {
                const active = range === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onRangeChange(option.value)}
                    aria-pressed={active}
                    className={`min-h-[32px] min-w-[40px] rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#146C43] ${
                      active
                        ? 'bg-white text-[#181A17] shadow-xs dark:bg-[#141714] dark:text-[#F2F4F0]'
                        : 'text-[#5C6158] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {activeTab === 'trend' && (
        <>
          <div className="relative mt-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-6 bottom-10 flex flex-col justify-between"
            >
              <div className="border-t border-dashed border-[#ECEEE9] dark:border-[#2A302A]" />
              <div className="border-t border-dashed border-[#ECEEE9] dark:border-[#2A302A]" />
              <div className="border-t border-[#D8DCD4] dark:border-[#2D332D]" />
            </div>

            <div
              data-testid="monthly-summary-bars"
              className={`relative ${
                months.length <= 6
                  ? 'grid grid-cols-6 gap-2 sm:gap-3'
                  : 'flex items-end gap-2 overflow-x-auto pb-1'
              }`}
            >
              {months.map((month, index) => {
                const ratio = month.totalCents > 0 ? month.totalCents / maxCents : 0;
                const heightPercent =
                  month.totalCents > 0 ? Math.max(10, Math.round(ratio * 100)) : 3;
                const isSelected = selectedMonthKey === month.monthKey;
                const showYearHint = index === 0 || month.monthKey.endsWith('-01');
                const yearShort = `'${month.monthKey.slice(2, 4)}`;

                let barColor = 'bg-[#E2E5DF] dark:bg-[#2D332D]';
                if (isSelected) {
                  barColor = 'bg-[#181A17] dark:bg-[#F2F4F0]';
                } else if (month.isCurrentMonth && month.totalCents > 0) {
                  barColor =
                    'bg-[#146C43] group-hover:bg-[#0F5333] dark:bg-[#22995E] dark:group-hover:bg-[#34D399]';
                } else if (month.totalCents > 0) {
                  barColor =
                    'bg-[#94BEA6] group-hover:bg-[#5E9776] dark:bg-[#37634B] dark:group-hover:bg-[#4F8B6A]';
                }

                return (
                  <button
                    key={month.monthKey}
                    type="button"
                    onClick={() => onSelectMonth(isSelected ? null : month.monthKey)}
                    aria-pressed={isSelected}
                    aria-label={`${formatMonthHeading(month.monthKey)}: ${formatCurrencyFromCents(month.totalCents, currencyCode)}, ${month.count} ${month.count === 1 ? 'entry' : 'entries'}`}
                    className={`group flex flex-col items-center justify-end rounded-xl px-1 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] ${
                      months.length > 6 ? 'min-w-[48px] flex-1' : 'w-full'
                    } ${
                      isSelected
                        ? 'bg-[#F4F5F2] ring-1 ring-[#D5D9D0] dark:bg-[#232823] dark:ring-[#3E463E]'
                        : 'hover:bg-[#F4F5F2]/70 dark:hover:bg-[#232823]/70'
                    }`}
                  >
                    <span
                      className={`mb-1.5 font-mono text-[11px] font-medium tabular-nums ${
                        isSelected || month.isCurrentMonth
                          ? 'text-[#181A17] dark:text-[#F2F4F0]'
                          : 'text-[#5C6158] dark:text-[#9EA59A]'
                      }`}
                    >
                      {formatCompactAmount(month.totalCents)}
                    </span>

                    <div className="flex h-34 w-full max-w-[36px] items-end justify-center">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-md transition-all duration-200 ${barColor}`}
                      />
                    </div>

                    <span
                      className={`mt-2 text-xs font-medium whitespace-nowrap ${
                        isSelected || month.isCurrentMonth
                          ? 'text-[#181A17] dark:text-[#F2F4F0]'
                          : 'text-[#5C6158] dark:text-[#9EA59A]'
                      }`}
                    >
                      {month.shortLabel}
                    </span>
                    <span className="h-3.5 text-[10px] text-[#8E9489] tabular-nums dark:text-[#767D73]">
                      {showYearHint ? yearShort : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
            <span>Tap a month bar to filter history</span>
            <span>Values in {currencyCode}</span>
          </div>
        </>
      )}

      {activeTab === 'categories' && (
        <div className="mt-5 space-y-2.5">
          {categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5C6158] dark:text-[#9EA59A]">
              No expenses in this period yet.
            </p>
          ) : (
            categoryBreakdown.map((item) => {
              const isSelected = selectedCategory === item.category;
              const widthPct = Math.max(4, Math.round((item.totalCents / maxCategoryCents) * 100));
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() =>
                    onSelectCategory(isSelected ? 'all' : item.category)
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#146C43] bg-[#146C43]/5 dark:border-[#22995E] dark:bg-[#22995E]/10'
                      : 'border-[#ECEEE9] hover:bg-[#F8F9F7] dark:border-[#2A302A] dark:hover:bg-[#232823]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-medium text-[#181A17] dark:text-[#F2F4F0]">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      <span>{item.label}</span>
                      <span className="text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                        ({item.count})
                      </span>
                    </div>
                    <div className="font-mono font-medium tabular-nums text-[#181A17] dark:text-[#F2F4F0]">
                      {formatCurrencyFromCents(item.totalCents, currencyCode)}{' '}
                      <span className="text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                        · {item.percent}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEE9] dark:bg-[#2A302A]">
                    <div
                      style={{ width: `${widthPct}%`, backgroundColor: item.colorHex }}
                      className="h-full rounded-full"
                    />
                  </div>
                </button>
              );
            })
          )}
          <p className="pt-1 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
            Tap a category to filter history
          </p>
        </div>
      )}

      {activeTab === 'merchants' && (
        <div className="mt-5 space-y-2.5">
          {merchantBreakdown.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5C6158] dark:text-[#9EA59A]">
              No stores recorded in this period yet.
            </p>
          ) : (
            merchantBreakdown.map((item) => {
              const isSelected =
                selectedMerchant?.toLowerCase() === item.source.toLowerCase();
              const widthPct = Math.max(4, Math.round((item.totalCents / maxMerchantCents) * 100));
              return (
                <button
                  key={item.source}
                  type="button"
                  onClick={() =>
                    onSelectMerchant(isSelected ? null : item.source)
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#146C43] bg-[#146C43]/5 dark:border-[#22995E] dark:bg-[#22995E]/10'
                      : 'border-[#ECEEE9] hover:bg-[#F8F9F7] dark:border-[#2A302A] dark:hover:bg-[#232823]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate font-medium text-[#181A17] dark:text-[#F2F4F0]">
                      <span>{item.source}</span>
                      <span className="ml-1.5 text-[11px] font-normal text-[#5C6158] dark:text-[#9EA59A]">
                        {item.count} {item.count === 1 ? 'visit' : 'visits'} · last{' '}
                        {formatDisplayDate(item.lastDate)}
                      </span>
                    </div>
                    <span className="font-mono font-medium tabular-nums text-[#181A17] shrink-0 dark:text-[#F2F4F0]">
                      {formatCurrencyFromCents(item.totalCents, currencyCode)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEE9] dark:bg-[#2A302A]">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#146C43] dark:bg-[#22995E]"
                    />
                  </div>
                </button>
              );
            })
          )}
          <p className="pt-1 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
            Tap a store to filter history
          </p>
        </div>
      )}
    </section>
  );
};
