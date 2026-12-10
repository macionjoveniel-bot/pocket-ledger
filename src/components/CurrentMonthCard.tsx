import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Pencil, Target, X } from 'lucide-react';
import type { CurrencyCode } from '../types/expense';
import {
  computeBudgetStatus,
  computeMonthDelta,
  formatCurrencyFromCents,
  formatDecimalFromCents,
  formatMonthHeading,
  formatShortMonthLabel,
  getCurrencyConfig,
  parseAmountToCents,
  shiftMonthKey,
  BudgetStatus,
} from '../utils/expenseLogic';

interface CurrentMonthCardProps {
  currentMonthKey: string;
  todayIso: string;
  currentMonthTotalCents: number;
  currentMonthCount: number;
  previousMonthTotalCents: number;
  allTimeTotalCents: number;
  allTimeCount: number;
  currencyCode: CurrencyCode;
  monthlyBudgetCents: number | null;
  onSaveMonthlyBudget: (cents: number | null) => Promise<void>;
}

export const CurrentMonthCard: React.FC<CurrentMonthCardProps> = ({
  currentMonthKey,
  todayIso,
  currentMonthTotalCents,
  currentMonthCount,
  previousMonthTotalCents,
  allTimeTotalCents,
  allTimeCount,
  currencyCode,
  monthlyBudgetCents,
  onSaveMonthlyBudget,
}) => {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  const currency = getCurrencyConfig(currencyCode);
  const prevMonthKey = shiftMonthKey(currentMonthKey, -1);
  const prevMonthShort = formatShortMonthLabel(prevMonthKey);
  const delta = computeMonthDelta(currentMonthTotalCents, previousMonthTotalCents);

  const numericCurrent = formatDecimalFromCents(currentMonthTotalCents);
  const averageEntryCents =
    allTimeCount > 0 ? Math.round(allTimeTotalCents / allTimeCount) : 0;

  const budgetStatus = computeBudgetStatus(
    currentMonthTotalCents,
    monthlyBudgetCents,
    todayIso,
  );

  let comparisonText = `No entries in ${prevMonthShort}`;
  let trendTone = 'text-[#5C6158] dark:text-[#9EA59A]';
  if (previousMonthTotalCents > 0) {
    if (delta.direction === 'up') {
      comparisonText = `${formatCurrencyFromCents(delta.diffCents, currencyCode)} more than ${prevMonthShort}`;
      trendTone = 'text-[#9A3412] dark:text-[#FDBA74]';
    } else if (delta.direction === 'down') {
      comparisonText = `${formatCurrencyFromCents(delta.diffCents, currencyCode)} less than ${prevMonthShort}`;
      trendTone = 'text-[#146C43] dark:text-[#4ADE80]';
    } else {
      comparisonText = `Matching ${prevMonthShort}`;
    }
  }

  const startEditingBudget = () => {
    setBudgetInput(
      monthlyBudgetCents && monthlyBudgetCents > 0
        ? (monthlyBudgetCents / 100).toFixed(2).replace(/\.00$/, '')
        : '',
    );
    setBudgetError(null);
    setIsEditingBudget(true);
  };

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = budgetInput.trim();
    if (!trimmed) {
      await onSaveMonthlyBudget(null);
      setIsEditingBudget(false);
      setBudgetError(null);
      return;
    }

    const parsed = parseAmountToCents(trimmed, currencyCode);
    if (!parsed.valid) {
      setBudgetError(parsed.error);
      return;
    }

    await onSaveMonthlyBudget(parsed.cents);
    setIsEditingBudget(false);
    setBudgetError(null);
  };

  const handleClearBudget = async () => {
    await onSaveMonthlyBudget(null);
    setIsEditingBudget(false);
    setBudgetError(null);
  };

  let progressBarClass = 'bg-[#146C43] dark:bg-[#22995E]';
  if (budgetStatus && budgetStatus.isOverBudget) {
    progressBarClass = 'bg-[#DC2626] dark:bg-[#EF4444]';
  } else if (budgetStatus && budgetStatus.isWarning) {
    progressBarClass = 'bg-[#D97706] dark:bg-[#F59E0B]';
  }

  return (
    <section
      aria-labelledby="current-month-heading"
      className="rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]">
        <div className="flex items-center gap-2">
          <h2 id="current-month-heading">Current Month</h2>
          <span aria-hidden="true">·</span>
          <span className="text-[#181A17] dark:text-[#F2F4F0]">
            {formatMonthHeading(currentMonthKey)}
          </span>
        </div>
        <span className="tabular-nums">
          {currentMonthCount} {currentMonthCount === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <p
        data-testid="current-month-total"
        className="mt-3 flex items-baseline font-display tracking-tight text-[#181A17] tabular-nums dark:text-[#F2F4F0]"
      >
        <span
          className={`${currency.prefixSpace ? 'mr-2' : 'mr-1'} text-lg font-semibold text-[#5C6158] dark:text-[#9EA59A]`}
        >
          {currency.symbol}
        </span>
        <span className="text-[2.375rem] leading-none font-bold sm:text-[2.75rem]">
          {numericCurrent}
        </span>
      </p>

      <p className={`mt-2.5 flex items-center gap-1 text-xs font-medium ${trendTone}`}>
        {previousMonthTotalCents > 0 && delta.direction === 'down' && (
          <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        {previousMonthTotalCents > 0 && delta.direction === 'up' && (
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{comparisonText}</span>
      </p>

      {/* Monthly Budget */}
      <div className="mt-4 rounded-xl border border-[#ECEEE9] bg-[#F8F9F7] p-3.5 dark:border-[#2A302A] dark:bg-[#141714]">
        {isEditingBudget ? (
          <form onSubmit={handleBudgetSubmit} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="monthly-budget-input"
                className="text-xs font-medium text-[#181A17] dark:text-[#F2F4F0]"
              >
                Monthly budget ({currency.code})
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsEditingBudget(false);
                  setBudgetError(null);
                }}
                aria-label="Cancel budget edit"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5C6158] hover:bg-[#E2E5DF] dark:text-[#9EA59A] dark:hover:bg-[#232823]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="monthly-budget-input"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 15000"
                value={budgetInput}
                onChange={(e) => {
                  setBudgetInput(e.target.value);
                  if (budgetError) setBudgetError(null);
                }}
                className="block w-full min-h-[38px] rounded-lg border border-[#D5D9D0] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#181A17] focus:border-[#146C43] focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]"
              />
              <button
                type="submit"
                aria-label="Save monthly budget"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#146C43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F5333] shrink-0"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
              {monthlyBudgetCents && (
                <button
                  type="button"
                  onClick={handleClearBudget}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C6158] hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#9EA59A] dark:hover:bg-[#232823] shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
            {budgetError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                {budgetError}
              </p>
            )}
          </form>
        ) : budgetStatus ? (
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-[#181A17] dark:text-[#F2F4F0]">
                <Target className="h-3.5 w-3.5 text-[#146C43] dark:text-[#4ADE80]" aria-hidden="true" />
                <span>
                  Budget: {formatCurrencyFromCents(budgetStatus.budgetCents, currencyCode)}
                </span>
              </div>
              <button
                type="button"
                onClick={startEditingBudget}
                aria-label="Edit monthly budget"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>

            <div
              role="progressbar"
              aria-valuenow={Math.min(100, budgetStatus.percentUsed)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly budget used"
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E5DF] dark:bg-[#2A302A]"
            >
              <div
                style={{ width: `${Math.min(100, Math.max(2, budgetStatus.percentUsed))}%` }}
                className={`h-full rounded-full transition-all duration-300 ${progressBarClass}`}
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums">
              {budgetStatus.isOverBudget ? (
                <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                  Over by {formatCurrencyFromCents(budgetStatus.overageCents, currencyCode)} (
                  {budgetStatus.percentUsed}%)
                </span>
              ) : (
                <span className="font-medium text-[#146C43] dark:text-[#4ADE80]">
                  {formatCurrencyFromCents(budgetStatus.remainingCents, currencyCode)} left (
                  {budgetStatus.percentUsed}% used)
                </span>
              )}
              {!budgetStatus.isOverBudget && (
                <span className="text-[#5C6158] dark:text-[#9EA59A]">
                  {formatCurrencyFromCents(budgetStatus.safeToSpendCents, currencyCode)} safe to spend today ·{' '}
                  {budgetStatus.daysLeftInMonth}d left
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>No monthly budget set</span>
            </div>
            <button
              type="button"
              onClick={startEditingBudget}
              className="rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823]"
            >
              Set budget
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#ECEEE9] pt-4 dark:border-[#2A302A]">
        <div>
          <p className="text-[11px] font-medium text-[#5C6158] dark:text-[#9EA59A]">All-time</p>
          <p
            data-testid="all-time-total"
            className="mt-1 font-display text-sm font-semibold text-[#181A17] tabular-nums sm:text-base dark:text-[#F2F4F0]"
          >
            {formatCurrencyFromCents(allTimeTotalCents, currencyCode)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#5C6158] dark:text-[#9EA59A]">Avg / entry</p>
          <p className="mt-1 font-display text-sm font-semibold text-[#181A17] tabular-nums sm:text-base dark:text-[#F2F4F0]">
            {formatCurrencyFromCents(averageEntryCents, currencyCode)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#5C6158] dark:text-[#9EA59A]">Entries</p>
          <p
            data-testid="all-time-count"
            className="mt-1 font-display text-sm font-semibold text-[#181A17] tabular-nums sm:text-base dark:text-[#F2F4F0]"
          >
            {allTimeCount}
          </p>
        </div>
      </div>
    </section>
  );
};
