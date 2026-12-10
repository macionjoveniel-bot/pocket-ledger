import React, { useState } from 'react';
import { Plus, Repeat, Trash2, X } from 'lucide-react';
import type { CurrencyCode, ExpenseCategory, RecurringTemplate } from '../types/expense';
import {
  EXPENSE_CATEGORIES,
  capitalizeFirstLetter,
  formatCurrencyFromCents,
  getCategoryMeta,
  getCurrencyConfig,
  inferCategoryFromSource,
  normalizeExpenseNote,
  normalizeExpenseSource,
  parseAmountToCents,
} from '../utils/expenseLogic';

interface RecurringTemplatesModalProps {
  isOpen: boolean;
  templates: RecurringTemplate[];
  currencyCode: CurrencyCode;
  onClose: () => void;
  onAddTemplate: (template: Omit<RecurringTemplate, 'id' | 'createdAt'>) => Promise<void>;
  onToggleAutoLog: (template: RecurringTemplate) => Promise<void>;
  onLogTemplateNow: (template: RecurringTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

export const RecurringTemplatesModal: React.FC<RecurringTemplatesModalProps> = ({
  isOpen,
  templates,
  currencyCode,
  onClose,
  onAddTemplate,
  onToggleAutoLog,
  onLogTemplateNow,
  onDeleteTemplate,
}) => {
  const [source, setSource] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('bills');
  const [note, setNote] = useState('');
  const [autoLog, setAutoLog] = useState(true);
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const currency = getCurrencyConfig(currencyCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanSource = normalizeExpenseSource(source);
    if (!cleanSource) {
      setError('Enter a store or bill name.');
      return;
    }

    const parsed = parseAmountToCents(amount, currencyCode);
    if (!parsed.valid) {
      setError(parsed.error);
      return;
    }

    const parsedDay = Math.max(1, Math.min(28, Number(dayOfMonth) || 1));
    await onAddTemplate({
      source: cleanSource,
      amountCents: parsed.cents,
      category,
      note: normalizeExpenseNote(note) || undefined,
      autoLog,
      dayOfMonth: parsedDay,
    });

    setSource('');
    setAmount('');
    setNote('');
    setNotice(`Added "${cleanSource}" template.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recurring-templates-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E5DF] bg-white p-5 shadow-xl sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="recurring-templates-title"
              className="flex items-center gap-2 text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
            >
              <Repeat className="h-4 w-4 text-[#146C43] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>Recurring Bills &amp; Templates</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              Log bills in one tap or auto-log them on a monthly due day.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recurring templates dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-3 rounded-xl border border-[#ECEEE9] bg-[#F8F9F7] p-4 dark:border-[#2A302A] dark:bg-[#141714]"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tpl-source"
                className="block text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]"
              >
                Bill or Store
              </label>
              <input
                id="tpl-source"
                type="text"
                placeholder="e.g. Internet, Rent"
                value={source}
                onChange={(e) => {
                  const val = capitalizeFirstLetter(e.target.value);
                  setSource(val);
                  if (val.trim()) {
                    setCategory(inferCategoryFromSource(val));
                  }
                }}
                className="mt-1 block w-full min-h-[40px] rounded-lg border border-[#D5D9D0] bg-white px-3 py-1.5 text-xs font-medium text-[#181A17] focus:border-[#146C43] focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]"
              />
            </div>

            <div>
              <label
                htmlFor="tpl-amount"
                className="block text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]"
              >
                Amount ({currency.code})
              </label>
              <input
                id="tpl-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 block w-full min-h-[40px] rounded-lg border border-[#D5D9D0] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#181A17] focus:border-[#146C43] focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tpl-category"
                className="block text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]"
              >
                Category
              </label>
              <select
                id="tpl-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 block w-full min-h-[40px] rounded-lg border border-[#D5D9D0] bg-white px-3 py-1.5 text-xs font-medium text-[#181A17] focus:border-[#146C43] focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:[color-scheme:dark]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white text-[#181A17] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tpl-note"
                className="block text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]"
              >
                Note (optional)
              </label>
              <input
                id="tpl-note"
                type="text"
                maxLength={120}
                placeholder="Monthly subscription"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 block w-full min-h-[40px] rounded-lg border border-[#D5D9D0] bg-white px-3 py-1.5 text-xs text-[#181A17] focus:border-[#146C43] focus:outline-2 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              <input
                type="checkbox"
                checked={autoLog}
                onChange={(e) => setAutoLog(e.target.checked)}
                className="h-4 w-4 rounded accent-[#146C43]"
              />
              <span>Auto-log monthly on day</span>
              <input
                type="number"
                min={1}
                max={28}
                disabled={!autoLog}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                aria-label="Day of month for auto-log"
                className="w-14 rounded-md border border-[#D5D9D0] bg-white px-2 py-1 text-center font-mono text-xs text-[#181A17] disabled:opacity-50 dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]"
              />
            </label>

            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#146C43] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F5333]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Template</span>
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-xs font-medium text-[#146C43] dark:text-[#4ADE80]">
              {notice}
            </p>
          )}
        </form>

        <div className="mt-4 space-y-2">
          {templates.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5C6158] dark:text-[#9EA59A]">
              No recurring templates saved yet.
            </p>
          ) : (
            templates.map((tpl) => {
              const cat = getCategoryMeta(tpl.category);
              return (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#ECEEE9] bg-white p-3 dark:border-[#2A302A] dark:bg-[#141714]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.colorHex }}
                      />
                      <p className="truncate text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                        {tpl.source}
                      </p>
                      <span className="font-mono text-xs font-semibold text-[#181A17] dark:text-[#F2F4F0]">
                        {formatCurrencyFromCents(tpl.amountCents, currencyCode)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                      {cat.label}
                      {tpl.note ? ` · ${tpl.note}` : ''}
                      {tpl.autoLog ? ` · Auto day ${tpl.dayOfMonth ?? 1}` : ' · Manual 1-tap'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleAutoLog(tpl)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                        tpl.autoLog
                          ? 'border-[#146C43] bg-[#146C43]/10 text-[#146C43] dark:border-[#22995E] dark:text-[#4ADE80]'
                          : 'border-[#D5D9D0] text-[#5C6158] dark:border-[#2D332D] dark:text-[#9EA59A]'
                      }`}
                    >
                      {tpl.autoLog ? 'Auto' : 'Manual'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onLogTemplateNow(tpl);
                        setNotice(`Logged ${tpl.source} for today.`);
                      }}
                      className="rounded-lg bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-semibold text-[#181A17] hover:bg-[#ECEEE9] dark:bg-[#232823] dark:text-[#F2F4F0] dark:hover:bg-[#2D332D]"
                    >
                      Log
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      aria-label={`Delete ${tpl.source} template`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C6158] hover:bg-[#FEE2E2] hover:text-[#B91C1C] dark:text-[#9EA59A] dark:hover:bg-[#451B1B] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
