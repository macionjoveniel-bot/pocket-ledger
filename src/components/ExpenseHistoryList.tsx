import React, { useMemo } from 'react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import type { CurrencyCode, Expense, ExpenseCategory } from '../types/expense';
import {
  formatCurrencyFromCents,
  formatDisplayDate,
  formatMonthHeading,
  getCategoryMeta,
  groupExpensesByMonth,
} from '../utils/expenseLogic';

interface ExpenseHistoryListProps {
  expenses: Expense[];
  totalExpenseCount: number;
  selectedMonthKey: string | null;
  selectedCategory: ExpenseCategory | 'all';
  selectedMerchant: string | null;
  searchQuery: string;
  todayIso: string;
  currencyCode: CurrencyCode;
  editingExpenseId: string | null;
  onSearchChange: (query: string) => void;
  onClearMonthFilter: () => void;
  onClearCategoryFilter: () => void;
  onClearMerchantFilter: () => void;
  onClearAllFilters: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

function getDateContextLabel(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) {
    return 'Today';
  }
  const [y, m, d] = todayIso.split('-').map(Number);
  const yesterdayObj = new Date(Date.UTC(y, m - 1, d - 1));
  const yesterdayIso = `${yesterdayObj.getUTCFullYear()}-${String(
    yesterdayObj.getUTCMonth() + 1,
  ).padStart(2, '0')}-${String(yesterdayObj.getUTCDate()).padStart(2, '0')}`;
  if (dateIso === yesterdayIso) {
    return 'Yesterday';
  }
  const [ey, em, ed] = dateIso.split('-').map(Number);
  const weekday = new Date(Date.UTC(ey, em - 1, ed)).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  return weekday;
}

function getSourceInitial(source: string): string {
  const trimmed = source.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : 'E';
}

export const ExpenseHistoryList: React.FC<ExpenseHistoryListProps> = ({
  expenses,
  totalExpenseCount,
  selectedMonthKey,
  selectedCategory,
  selectedMerchant,
  searchQuery,
  todayIso,
  currencyCode,
  editingExpenseId,
  onSearchChange,
  onClearMonthFilter,
  onClearCategoryFilter,
  onClearMerchantFilter,
  onClearAllFilters,
  onEditExpense,
  onDeleteExpense,
  onLoadSampleData,
}) => {
  const hasAnyFilter =
    Boolean(selectedMonthKey) ||
    selectedCategory !== 'all' ||
    Boolean(selectedMerchant) ||
    Boolean(searchQuery.trim());

  const headingSuffix = selectedMonthKey
    ? `${expenses.length} ${expenses.length === 1 ? 'entry' : 'entries'} in ${formatMonthHeading(selectedMonthKey)}`
    : `${expenses.length} ${expenses.length === 1 ? 'entry' : 'entries'}`;

  const groupedMonths = useMemo(() => groupExpensesByMonth(expenses), [expenses]);
  const filteredTotalCents = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amountCents, 0),
    [expenses],
  );

  return (
    <section
      id="section-history"
      aria-labelledby="history-heading"
      className="scroll-mt-18 rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2
            id="history-heading"
            className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
          >
            History
          </h2>
          <span className="text-xs text-[#5C6158] tabular-nums dark:text-[#9EA59A]">
            {headingSuffix}
          </span>
          {hasAnyFilter && expenses.length > 0 && (
            <span className="font-mono text-xs font-medium text-[#146C43] tabular-nums dark:text-[#4ADE80]">
              · {formatCurrencyFromCents(filteredTotalCents, currencyCode)}
            </span>
          )}
        </div>

        {hasAnyFilter && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium text-[#146C43] transition-colors hover:bg-[#ECEEE9] dark:text-[#4ADE80] dark:hover:bg-[#232823] whitespace-nowrap shrink-0"
          >
            Clear filters
          </button>
        )}
      </div>

      {totalExpenseCount > 0 && (
        <div className="mt-3 space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5C6158] dark:text-[#9EA59A]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search expenses by store, category, or note"
              placeholder="Search store, category, or note..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="block w-full min-h-[40px] rounded-xl border border-[#D5D9D0] bg-[#F4F5F2] py-2 pr-9 pl-9 text-xs font-medium text-[#181A17] placeholder:font-normal placeholder:text-[#8E9489] focus:border-[#146C43] focus:bg-white focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:placeholder:text-[#767D73] dark:focus:border-[#22995E] dark:focus:bg-[#141714]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#5C6158] hover:bg-[#E2E5DF] dark:text-[#9EA59A] dark:hover:bg-[#2D332D]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {(selectedMonthKey || selectedCategory !== 'all' || selectedMerchant) && (
            <div className="flex flex-wrap gap-1.5">
              {selectedMonthKey && (
                <button
                  type="button"
                  onClick={onClearMonthFilter}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5D9D0] bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#181A17] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0]"
                >
                  <span>Month: {formatMonthHeading(selectedMonthKey)}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={onClearCategoryFilter}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5D9D0] bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#181A17] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0]"
                >
                  <span>Category: {getCategoryMeta(selectedCategory).label}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {selectedMerchant && (
                <button
                  type="button"
                  onClick={onClearMerchantFilter}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5D9D0] bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#181A17] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0]"
                >
                  <span>Store: {selectedMerchant}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {expenses.length === 0 ? (
        <div className="mt-6 border-t border-[#ECEEE9] py-10 text-center dark:border-[#2A302A]">
          {hasAnyFilter && totalExpenseCount > 0 ? (
            <>
              <p className="text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                No matching expenses found
              </p>
              <p className="mt-1 text-xs text-[#5C6158] dark:text-[#9EA59A]">
                Try clearing your search or active month/category/store filters.
              </p>
              <button
                type="button"
                onClick={onClearAllFilters}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5D9D0] bg-[#F4F5F2] px-4 py-2 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:hover:bg-[#2D332D]"
              >
                Show all entries
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                No expenses saved yet
              </p>
              <p className="mt-1 text-xs text-[#5C6158] dark:text-[#9EA59A]">
                Enter an amount, store or merchant, and date above to store your first entry locally.
              </p>
              <button
                type="button"
                onClick={onLoadSampleData}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5D9D0] bg-[#F4F5F2] px-4 py-2 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:hover:bg-[#2D332D]"
              >
                Load sample entries
              </button>
            </>
          )}
        </div>
      ) : (
        <div data-testid="expense-history-list" className="mt-4 space-y-5">
          {groupedMonths.map((group) => (
            <div key={group.monthKey}>
              <div className="flex items-center justify-between border-b border-[#ECEEE9] pb-2 dark:border-[#2A302A]">
                <h3 className="text-xs font-semibold tracking-wide text-[#5C6158] dark:text-[#9EA59A]">
                  {group.heading}
                </h3>
                <span className="font-mono text-xs font-medium text-[#5C6158] tabular-nums dark:text-[#9EA59A]">
                  {formatCurrencyFromCents(group.totalCents, currencyCode)}
                </span>
              </div>

              <ul
                aria-label={`${group.heading} expense entries`}
                className="divide-y divide-[#F0F2EE] dark:divide-[#242924]"
              >
                {group.entries.map((expense) => {
                  const formattedAmount = formatCurrencyFromCents(
                    expense.amountCents,
                    currencyCode,
                  );
                  const formattedDate = formatDisplayDate(expense.date);
                  const contextDay = getDateContextLabel(expense.date, todayIso);
                  const sourceLabel = expense.source || 'General expense';
                  const initial = getSourceInitial(sourceLabel);
                  const categoryMeta = getCategoryMeta(expense.category);
                  const isEditing = editingExpenseId === expense.id;

                  return (
                    <li
                      key={expense.id}
                      className={`flex min-h-[60px] items-center justify-between gap-2 py-2.5 ${
                        isEditing ? 'rounded-xl bg-[#146C43]/5 px-2 dark:bg-[#22995E]/10' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          aria-hidden="true"
                          className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F2] font-display text-xs font-semibold text-[#181A17] dark:bg-[#232823] dark:text-[#F2F4F0]"
                        >
                          {initial}
                          <span
                            className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#1A1E1A]"
                            style={{ backgroundColor: categoryMeta.colorHex }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                              {sourceLabel}
                            </p>
                            <span className="rounded-md bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-medium text-[#5C6158] dark:bg-[#232823] dark:text-[#9EA59A]">
                              {categoryMeta.label}
                            </span>
                            {expense.tripName && (
                              <span className="rounded-md bg-[#0284C7]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#0284C7] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]">
                                {expense.tripName}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#5C6158] dark:text-[#9EA59A]">
                            <span>{formattedDate}</span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>{contextDay}</span>
                            {expense.note && (
                              <>
                                <span aria-hidden="true" className="mx-1.5">·</span>
                                <span className="italic">{expense.note}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <div className="mr-1 flex flex-col items-end leading-tight">
                          <span className="font-mono text-sm font-medium text-[#181A17] tabular-nums sm:text-[15px] dark:text-[#F2F4F0]">
                            {formattedAmount}
                          </span>
                          {expense.tripName &&
                            expense.originalAmountCents !== undefined &&
                            expense.originalCurrencyCode && (
                              <span className="font-mono text-[10px] tabular-nums text-[#5C6158] dark:text-[#9EA59A]">
                                {formatCurrencyFromCents(
                                  expense.originalAmountCents,
                                  expense.originalCurrencyCode,
                                )}
                              </span>
                            )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditExpense(expense)}
                          aria-label={`Edit ${sourceLabel} ${formattedAmount} on ${formattedDate}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#5C6158] transition-colors hover:bg-[#ECEEE9] hover:text-[#181A17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(expense)}
                          aria-label={`Delete ${sourceLabel} ${formattedAmount} on ${formattedDate}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#5C6158] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] dark:text-[#9EA59A] dark:hover:bg-[#451B1B] dark:hover:text-[#F87171]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
