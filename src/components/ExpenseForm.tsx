import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Check, Plus, Repeat, X } from 'lucide-react';
import type {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  RecurringTemplate,
} from '../types/expense';
import {
  EXPENSE_CATEGORIES,
  capitalizeFirstLetter,
  formatCurrencyFromCents,
  formatDisplayDate,
  getCategoryMeta,
  getCurrencyConfig,
  normalizeExpenseNote,
  validateExpenseInput,
} from '../utils/expenseLogic';
import {
  getMerchantSuggestions,
  resolveMerchantCategory,
  type CategoryOrigin,
  type MerchantCategoryMemory,
  type MerchantSuggestion,
} from '../utils/merchantMemory';
import {
  loadMerchantMemorySync,
  rememberMerchantCategory,
} from '../db/merchantMemoryStore';

interface ExpenseFormProps {
  expenses: Expense[];
  templates: RecurringTemplate[];
  defaultDate: string;
  currencyCode: CurrencyCode;
  editingExpense: Expense | null;
  amountInputRef?: React.RefObject<HTMLInputElement | null>;
  onAddExpense: (
    amountCents: number,
    source: string,
    date: string,
    category: ExpenseCategory,
    note?: string,
  ) => Promise<void>;
  onUpdateExpense: (
    id: string,
    amountCents: number,
    source: string,
    date: string,
    category: ExpenseCategory,
    note?: string,
  ) => Promise<void>;
  onCancelEdit: () => void;
  onQuickLogTemplate: (template: RecurringTemplate) => Promise<void>;
  onSaveAsTemplate: (
    amountCents: number,
    source: string,
    category: ExpenseCategory,
    note?: string,
  ) => Promise<void>;
  onOpenTemplatesModal: () => void;
  quickAdd: { amountCents: number; date: string; source?: string } | null;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  expenses,
  templates,
  defaultDate,
  currencyCode,
  editingExpense,
  amountInputRef,
  onAddExpense,
  onUpdateExpense,
  onCancelEdit,
  onQuickLogTemplate,
  onSaveAsTemplate,
  onOpenTemplatesModal,
  quickAdd,
}) => {
  const currency = getCurrencyConfig(currencyCode);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [category, setCategory] = useState<ExpenseCategory>('other');
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [note, setNote] = useState('');
  const [saveTemplateChecked, setSaveTemplateChecked] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; source?: string; date?: string }>({});
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const [merchantMemory, setMerchantMemory] = useState<MerchantCategoryMemory[]>(() =>
    loadMerchantMemorySync(),
  );
  const [categoryOrigin, setCategoryOrigin] = useState<CategoryOrigin>('default');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);

  useEffect(() => {
    if (editingExpense) {
      setAmount((editingExpense.amountCents / 100).toFixed(2));
      setSource(editingExpense.source);
      setDate(editingExpense.date);
      setCategory(editingExpense.category ?? 'other');
      setCategoryManuallySet(true);
      setCategoryOrigin('default');
      setNote(editingExpense.note ?? '');
      setSaveTemplateChecked(false);
      setErrors({});
      setLastSavedNotice(null);
    }
  }, [editingExpense]);

  useEffect(() => {
    if (quickAdd) {
      setAmount((quickAdd.amountCents / 100).toFixed(2));
      setDate(quickAdd.date);
      setSource(quickAdd.source ?? '');
      setCategory('other');
      setCategoryManuallySet(false);
      setErrors({});
      setLastSavedNotice(null);
    }
  }, [quickAdd]);

  const merchantSuggestions = useMemo(
    () =>
      getMerchantSuggestions({
        expenses,
        memory: merchantMemory,
        query: source,
        limit: 6,
      }),
    [expenses, merchantMemory, source],
  );

  const applyInferredCategory = (sourceValue: string) => {
    if (categoryManuallySet) return;
    const resolved = resolveMerchantCategory(sourceValue, expenses, merchantMemory);
    setCategory(resolved.category);
    setCategoryOrigin(resolved.origin);
  };

  const handleSourceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const capitalized = capitalizeFirstLetter(e.target.value);
    setSource(capitalized);
    setSuggestionsOpen(true);
    setActiveSuggestion(-1);
    applyInferredCategory(capitalized);
    if (errors.source) {
      setErrors((prev) => ({ ...prev, source: undefined }));
    }
  };

  const handleSelectSuggestion = (suggestion: MerchantSuggestion) => {
    setSource(suggestion.source);
    applyInferredCategory(suggestion.source);
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
    if (errors.source) {
      setErrors((prev) => ({ ...prev, source: undefined }));
    }
    if (!amount.trim()) {
      amountInputRef?.current?.focus();
    }
  };

  const handleSourceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (merchantSuggestions.length === 0) return;
      setSuggestionsOpen(true);
      setActiveSuggestion((prev) => (prev + 1) % merchantSuggestions.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (merchantSuggestions.length === 0) return;
      setSuggestionsOpen(true);
      setActiveSuggestion((prev) => (prev <= 0 ? merchantSuggestions.length - 1 : prev - 1));
      return;
    }
    if (e.key === 'Enter' && suggestionsOpen && activeSuggestion >= 0) {
      e.preventDefault();
      const chosen = merchantSuggestions[activeSuggestion];
      if (chosen) handleSelectSuggestion(chosen);
      return;
    }
    if (e.key === 'Escape') {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  const resetToCreateMode = () => {
    setAmount('');
    setSource('');
    setDate(defaultDate);
    setCategory('other');
    setCategoryManuallySet(false);
    setCategoryOrigin('default');
    setNote('');
    setSaveTemplateChecked(false);
    setErrors({});
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  };

  const handleCancelEdit = () => {
    resetToCreateMode();
    onCancelEdit();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const validation = validateExpenseInput(amount, source, date, currencyCode);
    if (!validation.valid) {
      setErrors(validation.errors);
      setLastSavedNotice(null);
      return;
    }

    const cleanNote = normalizeExpenseNote(note) || undefined;
    setErrors({});
    setIsSaving(true);
    try {
      if (editingExpense) {
        await onUpdateExpense(
          editingExpense.id,
          validation.amountCents,
          validation.source,
          validation.date,
          category,
          cleanNote,
        );
        setMerchantMemory(rememberMerchantCategory(validation.source, category));
        resetToCreateMode();
        setLastSavedNotice(
          `Updated ${formatCurrencyFromCents(validation.amountCents, currencyCode)} at ${validation.source}`,
        );
      } else {
        await onAddExpense(
          validation.amountCents,
          validation.source,
          validation.date,
          category,
          cleanNote,
        );
        setMerchantMemory(rememberMerchantCategory(validation.source, category));
        if (saveTemplateChecked) {
          await onSaveAsTemplate(
            validation.amountCents,
            validation.source,
            category,
            cleanNote,
          );
        }
        resetToCreateMode();
        setLastSavedNotice(
          `Saved ${formatCurrencyFromCents(validation.amountCents, currencyCode)} at ${validation.source} for ${formatDisplayDate(validation.date)}`,
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      id="section-add"
      aria-labelledby="add-expense-heading"
      className={`scroll-mt-18 rounded-2xl border bg-white p-5 sm:p-6 dark:bg-[#1A1E1A] ${
        editingExpense
          ? 'border-[#146C43] ring-1 ring-[#146C43]/30 dark:border-[#22995E]'
          : 'border-[#E2E5DF] dark:border-[#2D332D]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2
            id="add-expense-heading"
            className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
          >
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </h2>
          {editingExpense && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1 rounded-md bg-[#F4F5F2] px-2 py-0.5 text-[11px] font-medium text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] dark:bg-[#232823] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenTemplatesModal}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#146C43] hover:bg-[#ECEEE9] dark:text-[#4ADE80] dark:hover:bg-[#232823]"
        >
          <Repeat className="h-3 w-3" aria-hidden="true" />
          <span>Recurring ({templates.length})</span>
        </button>
      </div>

      {!editingExpense && templates.length > 0 && (
        <div className="mt-3 border-b border-[#ECEEE9] pb-3 dark:border-[#2A302A]">
          <p className="text-[11px] font-medium text-[#5C6158] dark:text-[#9EA59A]">
            1-tap recurring templates
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {templates.slice(0, 4).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={async () => {
                  await onQuickLogTemplate(tpl);
                  setLastSavedNotice(
                    `Logged ${formatCurrencyFromCents(tpl.amountCents, currencyCode)} at ${tpl.source}`,
                  );
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D5D9D0] bg-[#F4F5F2] px-2.5 py-1 text-xs font-medium text-[#181A17] transition-colors hover:border-[#146C43]/50 hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:hover:border-[#22995E]"
              >
                <Plus className="h-3 w-3 text-[#146C43] dark:text-[#4ADE80]" aria-hidden="true" />
                <span>{tpl.source}</span>
                <span className="font-mono text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                  {formatCurrencyFromCents(tpl.amountCents, currencyCode)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="expense-source"
            className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
          >
            Store or Merchant
          </label>
          <div
            className="relative"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setSuggestionsOpen(false);
                setActiveSuggestion(-1);
              }
            }}
          >
            <input
              id="expense-source"
              name="source"
              type="text"
              role="combobox"
              aria-expanded={suggestionsOpen && merchantSuggestions.length > 0}
              aria-controls="merchant-suggestions"
              aria-autocomplete="list"
              aria-activedescendant={
                suggestionsOpen && activeSuggestion >= 0
                  ? `merchant-option-${activeSuggestion}`
                  : undefined
              }
              autoCapitalize="sentences"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. Carrefour, Jollibee, Grab"
              value={source}
              onChange={handleSourceChange}
              onFocus={() => setSuggestionsOpen(true)}
              onKeyDown={handleSourceKeyDown}
              aria-invalid={Boolean(errors.source)}
              aria-describedby={errors.source ? 'source-error' : undefined}
              className={`mt-1.5 block w-full min-h-[46px] rounded-xl border bg-[#F4F5F2] px-3.5 py-2.5 text-sm font-medium text-[#181A17] placeholder:font-normal placeholder:text-[#8E9489] focus:bg-white focus:outline-2 focus:outline-offset-0 dark:bg-[#232823] dark:text-[#F2F4F0] dark:placeholder:text-[#767D73] dark:focus:bg-[#141714] ${
                errors.source
                  ? 'border-[#B91C1C] focus:outline-[#B91C1C]'
                  : 'border-[#D5D9D0] focus:border-[#146C43] focus:outline-[#146C43] dark:border-[#2D332D] dark:focus:border-[#22995E]'
              }`}
            />

            {suggestionsOpen && merchantSuggestions.length > 0 && (
              <div className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-[#D5D9D0] bg-white shadow-lg dark:border-[#2D332D] dark:bg-[#1A1E1A]">
                <p className="border-b border-[#ECEEE9] px-3 py-1.5 text-[10px] font-semibold tracking-wide text-[#5C6158] uppercase dark:border-[#2A302A] dark:text-[#9EA59A]">
                  {source.trim() ? 'Matching stores' : 'Frequent stores'}
                </p>
                <ul
                  id="merchant-suggestions"
                  role="listbox"
                  aria-label="Merchant suggestions"
                  className="max-h-64 overflow-y-auto py-1"
                >
                  {merchantSuggestions.map((suggestion, index) => {
                    const meta = suggestion.category
                      ? getCategoryMeta(suggestion.category)
                      : null;
                    const active = index === activeSuggestion;
                    return (
                      <li key={suggestion.key}>
                        <button
                          id={`merchant-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectSuggestion(suggestion)}
                          className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
                            active
                              ? 'bg-[#ECEEE9] dark:bg-[#232823]'
                              : 'hover:bg-[#F4F5F2] dark:hover:bg-[#232823]'
                          }`}
                        >
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                              {suggestion.source}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                              {meta ? (
                                <>
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: meta.colorHex }}
                                  />
                                  <span>{meta.label}</span>
                                  {suggestion.learned && (
                                    <span className="text-[#146C43] dark:text-[#4ADE80]">
                                      · learned
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span>No category yet</span>
                              )}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                            {suggestion.lastAmountCents !== undefined && (
                              <span className="font-mono text-[#181A17] tabular-nums dark:text-[#F2F4F0]">
                                {formatCurrencyFromCents(
                                  suggestion.lastAmountCents,
                                  currencyCode,
                                )}
                              </span>
                            )}
                            <span className="tabular-nums">
                              {suggestion.lastDate
                                ? `${suggestion.count}× · ${formatDisplayDate(suggestion.lastDate)}`
                                : `${suggestion.count}×`}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
          {errors.source && (
            <p id="source-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
              {errors.source}
            </p>
          )}
        </div>

        <div>
          <span className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]">
            Category
          </span>
          <div
            role="radiogroup"
            aria-label="Expense category"
            className="mt-1.5 flex flex-wrap gap-1.5"
          >
            {EXPENSE_CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setCategory(cat.id);
                    setCategoryManuallySet(true);
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'border-[#146C43] bg-[#146C43]/10 text-[#0F5333] dark:border-[#22995E] dark:bg-[#22995E]/20 dark:text-[#4ADE80]'
                      : 'border-[#D5D9D0] bg-[#F4F5F2] text-[#5C6158] hover:text-[#181A17] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.colorHex }}
                  />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
          {!categoryManuallySet && source.trim() && categoryOrigin !== 'default' && (
            <p className="mt-1.5 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
              {categoryOrigin === 'learned'
                ? 'Remembered from your past entries — tap a category to change.'
                : categoryOrigin === 'history'
                  ? 'Same as your last entry for this store — tap a category to change.'
                  : 'Suggested from the merchant name — tap a category to change.'}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="expense-amount"
              className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
            >
              Amount
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-xs font-semibold tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
              >
                {currency.symbol}
              </span>
              <input
                ref={amountInputRef}
                id="expense-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) {
                    setErrors((prev) => ({ ...prev, amount: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'amount-error' : undefined}
                className={`block w-full min-h-[46px] rounded-xl border bg-[#F4F5F2] py-2.5 pr-3.5 ${
                  currency.symbol.length >= 3
                    ? 'pl-13'
                    : currency.symbol.length === 2
                      ? 'pl-11'
                      : 'pl-8'
                } font-mono text-sm font-medium text-[#181A17] tabular-nums placeholder:font-normal placeholder:text-[#8E9489] focus:bg-white focus:outline-2 focus:outline-offset-0 dark:bg-[#232823] dark:text-[#F2F4F0] dark:placeholder:text-[#767D73] dark:focus:bg-[#141714] ${
                  errors.amount
                    ? 'border-[#B91C1C] focus:outline-[#B91C1C]'
                    : 'border-[#D5D9D0] focus:border-[#146C43] focus:outline-[#146C43] dark:border-[#2D332D] dark:focus:border-[#22995E]'
                }`}
              />
            </div>
            {errors.amount && (
              <p id="amount-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="expense-date"
              className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
            >
              Date
            </label>
            <input
              id="expense-date"
              name="date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) {
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'date-error' : undefined}
              className={`mt-1.5 block w-full min-h-[46px] rounded-xl border bg-[#F4F5F2] px-3.5 py-2.5 font-mono text-sm font-medium text-[#181A17] tabular-nums focus:bg-white focus:outline-2 focus:outline-offset-0 dark:bg-[#232823] dark:text-[#F2F4F0] dark:focus:bg-[#141714] ${
                errors.date
                  ? 'border-[#B91C1C] focus:outline-[#B91C1C]'
                  : 'border-[#D5D9D0] focus:border-[#146C43] focus:outline-[#146C43] dark:border-[#2D332D] dark:focus:border-[#22995E]'
              }`}
            />
            {errors.date && (
              <p id="date-error" role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                {errors.date}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="expense-note"
            className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
          >
            Note (optional)
          </label>
          <input
            id="expense-note"
            name="note"
            type="text"
            maxLength={120}
            placeholder="e.g. Weekly groceries, grab to airport"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1.5 block w-full min-h-[42px] rounded-xl border border-[#D5D9D0] bg-[#F4F5F2] px-3.5 py-2 text-sm text-[#181A17] placeholder:text-[#8E9489] focus:border-[#146C43] focus:bg-white focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:placeholder:text-[#767D73] dark:focus:border-[#22995E] dark:focus:bg-[#141714]"
          />
        </div>

        {!editingExpense && (
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#5C6158] dark:text-[#9EA59A]">
            <input
              type="checkbox"
              checked={saveTemplateChecked}
              onChange={(e) => setSaveTemplateChecked(e.target.checked)}
              className="h-4 w-4 rounded border-[#D5D9D0] accent-[#146C43]"
            />
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Also save as a quick recurring template</span>
          </label>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex w-full min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#146C43] px-5 py-3 text-base font-semibold text-white shadow-md shadow-black/10 transition-all duration-150 hover:bg-[#0F5333] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] disabled:opacity-60"
          >
            {editingExpense ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isSaving
                ? 'Saving...'
                : editingExpense
                  ? 'Update Expense'
                  : 'Save Expense'}
            </span>
          </button>

          {editingExpense && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[#D5D9D0] bg-white px-5 py-2.5 text-sm font-semibold text-[#181A17] shadow-sm transition-colors hover:border-[#B91C1C] hover:bg-[#FEF2F2] hover:text-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] dark:border-[#3A423A] dark:bg-[#141714] dark:text-[#F2F4F0] dark:hover:border-[#F87171] dark:hover:bg-[#451B1B] dark:hover:text-[#F87171]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel edit</span>
            </button>
          )}
        </div>

        {lastSavedNotice && (
          <p
            role="status"
            aria-live="polite"
            className="flex items-center gap-1.5 text-xs font-medium text-[#146C43] dark:text-[#4ADE80]"
          >
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{lastSavedNotice}</span>
          </p>
        )}
      </form>
    </section>
  );
};
