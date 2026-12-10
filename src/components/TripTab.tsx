import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  MapPin,
  Pencil,
  Plane,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  RecurringTemplate,
  TripConfig,
} from '../types/expense';
import {
  SUPPORTED_CURRENCIES,
  formatCurrencyFromCents,
  formatDisplayDate,
  convertToMainCents,
  convertToTripCents,
  formatExchangeRate,
  getCurrencyConfig,
  isValidTripRate,
  normalizeTripName,
} from '../utils/expenseLogic';
import { ExpenseForm } from './ExpenseForm';
import { RateLookupError, fetchLiveTripRate, formatRateForInput } from '../utils/exchangeRates';

interface TripTabProps {
  tripConfig: TripConfig | null;
  mainCurrencyCode: CurrencyCode;
  expenses: Expense[];
  defaultDate: string;
  editingExpense: Expense | null;
  amountInputRef?: React.RefObject<HTMLInputElement | null>;
  quickAdd: { amountCents: number; date: string; source?: string } | null;
  onSaveTripConfig: (next: TripConfig) => Promise<void>;
  onEndTrip: () => Promise<void>;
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
}

const inputClass =
  'mt-1.5 block w-full min-h-[46px] rounded-xl border border-[#D5D9D0] bg-[#F4F5F2] px-3.5 py-2.5 text-sm font-medium text-[#181A17] placeholder:font-normal placeholder:text-[#8E9489] focus:border-[#146C43] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#232823] dark:text-[#F2F4F0] dark:placeholder:text-[#767D73] dark:focus:border-[#22995E] dark:focus:bg-[#141714]';

export const TripTab: React.FC<TripTabProps> = ({
  tripConfig,
  mainCurrencyCode,
  expenses,
  defaultDate,
  editingExpense,
  amountInputRef,
  quickAdd,
  onSaveTripConfig,
  onEndTrip,
  onAddExpense,
  onUpdateExpense,
  onCancelEdit,
  onQuickLogTemplate,
  onSaveAsTemplate,
  onOpenTemplatesModal,
}) => {
  const [name, setName] = useState(tripConfig?.name ?? '');
  const [tripCurrency, setTripCurrency] = useState<CurrencyCode>(
    tripConfig?.currencyCode ?? 'USD',
  );
  const [rateInput, setRateInput] = useState(tripConfig ? String(tripConfig.rate) : '');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditingSetup, setIsEditingSetup] = useState(!tripConfig);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [rateNotice, setRateNotice] = useState<{
    kind: 'live' | 'error';
    message: string;
  } | null>(null);
  const rateRequestRef = useRef(0);
  const rateEditedRef = useRef(false);

  useEffect(() => {
    setName(tripConfig?.name ?? '');
    setTripCurrency(tripConfig?.currencyCode ?? 'USD');
    setRateInput(tripConfig ? String(tripConfig.rate) : '');
    setIsEditingSetup(!tripConfig);
    setRateNotice(null);
    setError(null);
    rateEditedRef.current = false;
    rateRequestRef.current += 1;
  }, [tripConfig]);

  const mainCurrency = getCurrencyConfig(mainCurrencyCode);
  const localCurrency = getCurrencyConfig(tripCurrency);
  const parsedRate = Number.parseFloat(rateInput.replace(/,/g, '.'));
  const rateValid = isValidTripRate(parsedRate);

  const requestLiveRate = useCallback(
    async (code: CurrencyCode) => {
      if (code === mainCurrencyCode) {
        setRateInput('1');
        setRateNotice({ kind: 'live', message: 'Same as your main currency.' });
        return;
      }

      const requestId = ++rateRequestRef.current;
      setIsFetchingRate(true);
      try {
        const result = await fetchLiveTripRate(code, mainCurrencyCode);
        if (rateRequestRef.current !== requestId) return;

        rateEditedRef.current = false;
        setRateInput(formatRateForInput(result.rate));
        setRateNotice({
          kind: 'live',
          message: result.date
            ? `Live market rate from ${formatDisplayDate(result.date)}.`
            : 'Live market rate.',
        });
      } catch (err: unknown) {
        if (rateRequestRef.current !== requestId) return;

        if (err instanceof RateLookupError) {
          const offline = err.kind === 'offline';
          setRateNotice({
            kind: 'error',
            message: offline
              ? 'You’re offline — enter the rate manually.'
              : 'Couldn’t fetch the live rate. Enter it manually or tap Live rate to retry.',
          });
        } else {
          setRateNotice({
            kind: 'error',
            message: 'An unknown error occurred while fetching the rate.',
          });
        }
      } finally {
        if (rateRequestRef.current === requestId) setIsFetchingRate(false);
      }
    },
    [mainCurrencyCode],
  );

  // Fill the rate in automatically while the setup form is open: on first
  // open, after switching currency, or after clearing the field by hand.
  useEffect(() => {
    if (!isEditingSetup) return;

    if (tripCurrency === mainCurrencyCode) {
      setRateInput((current) => (current.trim() ? current : '1'));
      return;
    }
    if (rateEditedRef.current) return;
    if (rateInput.trim() !== '') return;

    void requestLiveRate(tripCurrency);
  }, [isEditingSetup, tripCurrency, mainCurrencyCode, rateInput, requestLiveRate]);

  const tripExpenses = useMemo(() => {
    if (!tripConfig) return [];
    return expenses.filter((item) => item.tripName === tripConfig.name);
  }, [expenses, tripConfig]);

  // The edit form works in trip currency, but expenses store their main-currency
  // amount. Show the original trip amount and convert edits back on save.
  const tripEditingExpense = useMemo(() => {
    if (!editingExpense || !tripConfig) return editingExpense;
    const editingRate = editingExpense.exchangeRate ?? tripConfig.rate;
    return {
      ...editingExpense,
      amountCents:
        editingExpense.originalAmountCents ??
        convertToTripCents(editingExpense.amountCents, editingRate),
    };
  }, [editingExpense, tripConfig]);

  const handleUpdateTripExpense = useCallback(
    async (
      id: string,
      amountCents: number,
      source: string,
      date: string,
      category: ExpenseCategory,
      note?: string,
    ) => {
      if (!tripConfig) return;
      const rate =
        editingExpense?.id === id && isValidTripRate(editingExpense.exchangeRate)
          ? editingExpense.exchangeRate
          : tripConfig.rate;
      await onUpdateExpense(
        id,
        convertToMainCents(amountCents, rate),
        source,
        date,
        category,
        note,
      );
    },
    [editingExpense, onUpdateExpense, tripConfig],
  );

  const totals = useMemo(() => {
    let localCents = 0;
    let mainCents = 0;
    for (const item of tripExpenses) {
      mainCents += item.amountCents;
      if (
        !tripConfig ||
        !item.originalCurrencyCode ||
        item.originalCurrencyCode === tripConfig.currencyCode
      ) {
        localCents += item.originalAmountCents ?? 0;
      }
    }
    return { localCents, mainCents, count: tripExpenses.length };
  }, [tripExpenses, tripConfig]);

  const handleTripCurrencyChange = (code: CurrencyCode) => {
    setTripCurrency(code);
    rateEditedRef.current = false;
    setRateNotice(null);
    if (error) setError(null);

    if (code === mainCurrencyCode) {
      setRateInput('1');
      setRateNotice({ kind: 'live', message: 'Same as your main currency.' });
    } else {
      setRateInput('');
    }
  };

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanName = normalizeTripName(name);
    if (!cleanName) {
      setError('Give this trip a name, like “Japan 2027”.');
      setStatus(null);
      return;
    }
    if (!rateValid) {
      setError('Enter the exchange rate as a number greater than 0.');
      setStatus(null);
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSaveTripConfig({
        name: cleanName,
        currencyCode: tripCurrency,
        rate: parsedRate,
        createdAt: tripConfig?.createdAt ?? Date.now(),
      });
      setIsEditingSetup(false);
      setStatus(
        tripConfig
          ? 'Trip updated. New entries use the new currency and rate.'
          : 'Trip started. Add your first expense below.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleEndTrip = async () => {
    setConfirmEnd(false);
    rateRequestRef.current += 1;
    rateEditedRef.current = false;
    setRateNotice(null);
    setIsFetchingRate(false);
    await onEndTrip();
    setName('');
    setRateInput('');
    setStatus('Trip ended. Your entries stay in the main ledger.');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="space-y-6 lg:sticky lg:top-[calc(5rem+env(safe-area-inset-top))] lg:col-span-5">
        <section
          aria-labelledby="trip-setup-heading"
          className="rounded-2xl border border-[#E2E5DF] bg-white p-5 shadow-sm dark:border-[#2D332D] dark:bg-[#1A1E1A]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0284C7]/10 text-[#0284C7] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]"
              >
                <Plane className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="trip-setup-heading"
                  className="text-lg font-bold tracking-tight text-[#181A17] dark:text-[#F2F4F0]"
                >
                  {tripConfig ? tripConfig.name : 'Start a trip'}
                </h2>
                <p className="text-xs text-[#5C6158] dark:text-[#9EA59A]">
                  {tripConfig
                    ? `Entries in ${localCurrency.code}, saved to your ledger in ${mainCurrency.code}.`
                    : 'Track a trip in its own currency. Everything converts into your main ledger.'}
                </p>
              </div>
            </div>
            {tripConfig && !isEditingSetup && (
              <button
                type="button"
                onClick={() => setIsEditingSetup(true)}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#146C43] hover:bg-[#ECEEE9] dark:text-[#4ADE80] dark:hover:bg-[#232823]"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
          </div>

          {isEditingSetup ? (
            <form onSubmit={handleSaveSetup} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="trip-name"
                  className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
                >
                  Trip name
                </label>
                <input
                  id="trip-name"
                  type="text"
                  maxLength={40}
                  placeholder="e.g. Japan 2027, Bali week"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="trip-currency"
                    className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
                  >
                    Trip currency
                  </label>
                  <select
                    id="trip-currency"
                    value={tripCurrency}
                    onChange={(e) => handleTripCurrencyChange(e.target.value as CurrencyCode)}
                    className={inputClass}
                  >
                    {SUPPORTED_CURRENCIES.map((currency) => (
                      <option key={currency.code} value={currency.code}>
                        {currency.code} — {currency.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="trip-rate"
                      className="block text-xs font-medium tracking-wide text-[#5C6158] dark:text-[#9EA59A]"
                    >
                      Rate: 1 {localCurrency.code} equals
                    </label>
                    <button
                      type="button"
                      onClick={() => void requestLiveRate(tripCurrency)}
                      disabled={isFetchingRate}
                      aria-label={`Fetch the live exchange rate from ${tripCurrency} to ${mainCurrencyCode}`}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-[#146C43] hover:bg-[#ECEEE9] disabled:opacity-60 dark:text-[#4ADE80] dark:hover:bg-[#232823]"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${isFetchingRate ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isFetchingRate ? 'Fetching…' : 'Live rate'}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-xs font-semibold text-[#5C6158] dark:text-[#9EA59A]"
                    >
                      {mainCurrency.symbol}
                    </span>
                    <input
                      id="trip-rate"
                      type="text"
                      inputMode="decimal"
                      placeholder="0.0000"
                      value={rateInput}
                      onChange={(e) => {
                        rateEditedRef.current = true;
                        setRateInput(e.target.value);
                        if (error) setError(null);
                        if (rateNotice?.kind === 'error') setRateNotice(null);
                      }}
                      className={`${inputClass} pl-12 font-mono tabular-nums`}
                    />
                  </div>
                </div>
              </div>

              <p className="rounded-lg bg-[#F4F5F2] px-3 py-2 text-[11px] text-[#5C6158] dark:bg-[#232823] dark:text-[#9EA59A]">
                {rateValid
                  ? `1 ${localCurrency.code} = ${mainCurrency.code} ${formatExchangeRate(parsedRate)} · 1 ${mainCurrency.code} = ${formatExchangeRate(1 / parsedRate)} ${localCurrency.code}`
                  : `Find today’s rate: how many ${mainCurrency.code} is 1 ${localCurrency.code} worth?`}
              </p>

              {isFetchingRate ? (
                <p
                  role="status"
                  className="flex items-center gap-1.5 text-[11px] font-medium text-[#5C6158] dark:text-[#9EA59A]"
                >
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  <span>Getting today’s rate…</span>
                </p>
              ) : rateNotice ? (
                <p
                  role="status"
                  className={`flex items-center gap-1.5 text-[11px] font-medium ${
                    rateNotice.kind === 'live'
                      ? 'text-[#146C43] dark:text-[#4ADE80]'
                      : 'text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {rateNotice.kind === 'live' && (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{rateNotice.message}</span>
                </p>
              ) : null}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#146C43] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0F5333] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{isSaving ? 'Saving...' : tripConfig ? 'Save changes' : 'Start trip'}</span>
                </button>
                {tripConfig && (
                  <button
                    type="button"
                    onClick={() => setIsEditingSetup(false)}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#D5D9D0] px-4 py-2.5 text-sm font-medium text-[#5C6158] hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:text-[#9EA59A] dark:hover:bg-[#232823]"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="mt-4 space-y-3">
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-[#F4F5F2] px-3 py-2.5 dark:bg-[#232823]">
                  <dt className="text-[#5C6158] dark:text-[#9EA59A]">Trip currency</dt>
                  <dd className="mt-0.5 font-semibold text-[#181A17] dark:text-[#F2F4F0]">
                    {localCurrency.code} ({localCurrency.symbol})
                  </dd>
                </div>
                <div className="rounded-xl bg-[#F4F5F2] px-3 py-2.5 dark:bg-[#232823]">
                  <dt className="text-[#5C6158] dark:text-[#9EA59A]">Exchange rate</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#181A17] dark:text-[#F2F4F0]">
                    1 {localCurrency.code} = {formatExchangeRate(tripConfig?.rate ?? 0)}{' '}
                    {mainCurrency.code}
                  </dd>
                </div>
              </dl>

              {confirmEnd ? (
                <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 dark:border-[#7F1D1D] dark:bg-[#451B1B]">
                  <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                    End this trip? Entries stay in your main ledger.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={handleEndTrip}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Yes, end trip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEnd(false)}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#D5D9D0] px-3 py-1.5 text-xs font-medium text-[#5C6158] hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:text-[#9EA59A] dark:hover:bg-[#232823]"
                    >
                      Keep trip
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEnd(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] dark:text-[#F87171] dark:hover:bg-[#451B1B]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>End trip</span>
                </button>
              )}
            </div>
          )}

          {status && (
            <p
              role="status"
              className="mt-3 text-xs font-medium text-[#146C43] dark:text-[#4ADE80]"
            >
              {status}
            </p>
          )}
        </section>

        {tripConfig && (
          <section
            aria-labelledby="trip-total-heading"
            className="rounded-2xl border border-[#E2E5DF] bg-white p-5 shadow-sm dark:border-[#2D332D] dark:bg-[#1A1E1A]"
          >
            <h2
              id="trip-total-heading"
              className="flex items-center gap-2 text-sm font-semibold text-[#181A17] dark:text-[#F2F4F0]"
            >
              <Wallet className="h-4 w-4 text-[#146C43] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>Trip spend</span>
            </h2>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#181A17] tabular-nums dark:text-[#F2F4F0]">
              {formatCurrencyFromCents(totals.localCents, tripConfig.currencyCode)}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
              <span>
                {formatCurrencyFromCents(totals.mainCents, mainCurrencyCode)} · {totals.count}{' '}
                {totals.count === 1 ? 'entry' : 'entries'}
              </span>
            </p>

            {tripConfig.mainCurrencyCode &&
              tripConfig.mainCurrencyCode !== mainCurrencyCode && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#451B1B] dark:text-[#FCA5A5]"
                >
                  Your main currency changed from {tripConfig.mainCurrencyCode} to{' '}
                  {mainCurrencyCode}. Edit the trip rate so new conversions stay accurate.
                </p>
              )}

            {tripExpenses.length > 0 ? (
              <ul className="mt-3 divide-y divide-[#ECEEE9] dark:divide-[#2A302A]">
                {tripExpenses.slice(0, 6).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#181A17] dark:text-[#F2F4F0]">
                        {item.source || 'Expense'}
                      </p>
                      <p className="text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                        {formatDisplayDate(item.date)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-xs font-semibold tabular-nums text-[#181A17] dark:text-[#F2F4F0]">
                        {formatCurrencyFromCents(
                          item.originalAmountCents ?? item.amountCents,
                          item.originalCurrencyCode ?? tripConfig.currencyCode,
                        )}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[#5C6158] dark:text-[#9EA59A]">
                        {formatCurrencyFromCents(item.amountCents, mainCurrencyCode)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>No trip entries yet. Add one below.</span>
              </p>
            )}
          </section>
        )}
      </div>

      <div className="space-y-6 lg:col-span-7">
        {tripConfig ? (
          <ExpenseForm
            expenses={expenses}
            templates={[]}
            defaultDate={defaultDate}
            currencyCode={tripConfig.currencyCode}
            editingExpense={tripEditingExpense}
            amountInputRef={amountInputRef}
            onAddExpense={onAddExpense}
            onUpdateExpense={handleUpdateTripExpense}
            onCancelEdit={onCancelEdit}
            onQuickLogTemplate={onQuickLogTemplate}
            onSaveAsTemplate={onSaveAsTemplate}
            onOpenTemplatesModal={onOpenTemplatesModal}
            quickAdd={quickAdd}
          />
        ) : (
          <section className="rounded-2xl border border-dashed border-[#D5D9D0] bg-white p-8 text-center dark:border-[#2D332D] dark:bg-[#1A1E1A]">
            <span
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0284C7]/10 text-[#0284C7] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]"
            >
              <Plane className="h-6 w-6" />
            </span>
            <h2 className="mt-3 text-sm font-semibold text-[#181A17] dark:text-[#F2F4F0]">
              Name your trip and pick its currency
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#5C6158] dark:text-[#9EA59A]">
              Enter prices in the local currency. Pocket Ledger converts each one into{' '}
              {mainCurrency.code} so your main totals stay accurate.
            </p>
          </section>
        )}
      </div>
    </div>
  );
};
