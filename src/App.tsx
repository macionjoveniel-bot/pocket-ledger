import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Download,
  List,
  Moon,
  Plane,
  PlusCircle,
  RotateCcw,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CurrentMonthCard } from './components/CurrentMonthCard';
import { DataBackupModal } from './components/DataBackupModal';
import { DocsDrawer } from './components/DocsDrawer';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseHistoryList } from './components/ExpenseHistoryList';
import { MonthlySummaryGraph } from './components/MonthlySummaryGraph';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RecurringTemplatesModal } from './components/RecurringTemplatesModal';
import { SharedDevicesTab } from './components/SharedDevicesTab';
import { TripTab } from './components/TripTab';
import {
  getStoredBudgetSync,
  getStoredCurrencySync,
  getStoredThemeSync,
  getStoredTripConfigSync,
  insertExpense,
  loadInitialExpenses,
  loadMonthlyBudget,
  loadRecurringTemplates,
  loadSelectedCurrency,
  loadThemeMode,
  loadTripConfig,
  removeExpense,
  removeRecurringTemplate,
  replaceAllExpenses,
  replaceRecurringTemplates,
  saveMonthlyBudget,
  saveSelectedCurrency,
  saveThemeMode,
  saveTripConfig,
  seedSampleExpenses,
  updateExpense,
  upsertRecurringTemplate,
} from './db/expenseDb';
import type {
  BackupPayload,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  GraphRange,
  RecurringTemplate,
  ThemeMode,
  TripConfig,
} from './types/expense';
import {
  SUPPORTED_CURRENCIES,
  buildBackupJson,
  buildExpensesCsv,
  buildMonthlySummary,
  computeBudgetStatus,
  computeDueRecurringEntries,
  convertToMainCents,
  convertToTripCents,
  filterExpenses,
  formatCurrencyFromCents,
  formatMonthHeading,
  getCurrencyConfig,
  getLocalTodayIso,
  getMonthKey,
  getMonthlyTotalCents,
  isSupportedCurrencyCode,
  shiftMonthKey,
  sortExpensesDescending,
} from './utils/expenseLogic';
import { exportTextFile, syncSystemTheme } from './utils/exportShare';
import { addQuickAddListener, syncHomeWidget } from './utils/widgetSync';

function makeUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type AppTab = 'my-ledger' | 'trip' | 'shared';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('my-ledger');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [templates, setTemplates] = useState<RecurringTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [graphRange, setGraphRange] = useState<GraphRange>('6m');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | 'all'>('all');
  const [selectedMerchant, setSelectedMerchant] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(() => getStoredCurrencySync());
  const [monthlyBudgetCents, setMonthlyBudgetCents] = useState<number | null>(() =>
    getStoredBudgetSync(),
  );
  const [tripConfig, setTripConfig] = useState<TripConfig | null>(() => getStoredTripConfigSync());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredThemeSync());
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletedUndoExpense, setDeletedUndoExpense] = useState<Expense | null>(null);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState<{
    amountCents: number;
    date: string;
    source?: string;
  } | null>(null);

  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todayIso = getLocalTodayIso();
  const currentMonthKey = getMonthKey(todayIso);
  const previousMonthKey = shiftMonthKey(currentMonthKey, -1);
  const selectedCurrency = getCurrencyConfig(currencyCode);

  useEffect(() => {
    void syncSystemTheme(themeMode);
  }, [themeMode]);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadInitialExpenses(),
      loadSelectedCurrency(),
      loadMonthlyBudget(),
      loadThemeMode(),
      loadRecurringTemplates(),
      loadTripConfig(),
    ])
      .then(async ([{ expenses: loaded }, storedCurrency, storedBudget, storedTheme, loadedTemplates, storedTrip]) => {
        if (!active) return;

        const { newExpenses, updatedTemplates } = computeDueRecurringEntries(
          loadedTemplates,
          getLocalTodayIso(),
        );

        let finalExpenses = loaded;
        if (newExpenses.length > 0) {
          const existingIds = new Set(loaded.map((e) => e.id));
          const trulyNew = newExpenses.filter((e) => !existingIds.has(e.id));
          for (const item of trulyNew) {
            await insertExpense(item);
          }
          await replaceRecurringTemplates(updatedTemplates);
          finalExpenses = sortExpensesDescending([...trulyNew, ...loaded]);
        }

        if (!active) return;
        setExpenses(finalExpenses);
        setTemplates(updatedTemplates);
        setCurrencyCode(storedCurrency);
        setMonthlyBudgetCents(storedBudget);
        setThemeMode(storedTheme);
        setTripConfig(storedTrip);
        setLoadError(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadError('Unable to access local database storage.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const scrollToSection = (sectionId: string, focusAmount = false) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (focusAmount) {
      setTimeout(() => amountInputRef.current?.focus(), 180);
    }
  };

  const handleAddExpense = async (
    amountCents: number,
    source: string,
    date: string,
    category: ExpenseCategory,
    note?: string,
  ) => {
    const newExpense: Expense = {
      id: makeUniqueId('exp'),
      amountCents,
      source,
      date,
      category,
      note,
      createdAt: Date.now(),
    };

    await insertExpense(newExpense);
    setExpenses((prev) => sortExpensesDescending([newExpense, ...prev]));

    const entryMonth = getMonthKey(date);
    if (selectedMonthKey && selectedMonthKey !== entryMonth) {
      setSelectedMonthKey(null);
    }
  };

  const handleAddTripExpense = async (
    amountCents: number,
    source: string,
    date: string,
    category: ExpenseCategory,
    note?: string,
  ) => {
    if (!tripConfig) return;
    const mainAmountCents = convertToMainCents(amountCents, tripConfig.rate);

    const newExpense: Expense = {
      id: makeUniqueId('exp'),
      amountCents: mainAmountCents,
      source,
      date,
      category,
      note,
      createdAt: Date.now(),
      tripName: tripConfig.name,
      originalAmountCents: amountCents,
      originalCurrencyCode: tripConfig.currencyCode,
      exchangeRate: tripConfig.rate,
    };

    await insertExpense(newExpense);
    setExpenses((prev) => sortExpensesDescending([newExpense, ...prev]));

    const entryMonth = getMonthKey(date);
    if (selectedMonthKey && selectedMonthKey !== entryMonth) {
      setSelectedMonthKey(null);
    }
  };

  const handleStartEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    scrollToSection('section-add', true);
  };

  const handleUpdateExpense = async (
    id: string,
    amountCents: number,
    source: string,
    date: string,
    category: ExpenseCategory,
    note?: string,
  ) => {
    const existing = expenses.find((item) => item.id === id);
    if (!existing) return;

    const updatedExpense: Expense = {
      ...existing,
      amountCents,
      source,
      date,
      category,
      note,
      ...(existing.tripName && existing.exchangeRate
        ? { originalAmountCents: convertToTripCents(amountCents, existing.exchangeRate) }
        : {}),
    };

    await updateExpense(updatedExpense);
    setExpenses((prev) =>
      sortExpensesDescending(
        prev.map((item) => (item.id === id ? updatedExpense : item))
      )
    );
    setEditingExpense(null);
  };

  const handleDeleteExpense = async (expense: Expense) => {
    await removeExpense(expense.id);
    setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
    if (editingExpense?.id === expense.id) {
      setEditingExpense(null);
    }

    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
    }
    setDeletedUndoExpense(expense);
    undoTimerRef.current = setTimeout(() => {
      setDeletedUndoExpense(null);
    }, 6000);
  };

  const handleUndoDelete = async () => {
    if (!deletedUndoExpense) return;
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
    }
    const toRestore = deletedUndoExpense;
    setDeletedUndoExpense(null);
    await insertExpense(toRestore);
    setExpenses((prev) =>
      sortExpensesDescending([toRestore, ...prev.filter((e) => e.id !== toRestore.id)]),
    );
  };

  const handleLoadSampleData = async () => {
    const seeded = await seedSampleExpenses();
    setExpenses(seeded);
    setSelectedMonthKey(null);
    setSelectedCategory('all');
    setSelectedMerchant(null);
    setSearchQuery('');
  };

  const handleCurrencyChange = (nextCode: CurrencyCode) => {
    if (!isSupportedCurrencyCode(nextCode)) return;
    setCurrencyCode(nextCode);
    void saveSelectedCurrency(nextCode);
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = themeMode === 'light' ? 'dark' : 'light';
    setThemeMode(nextTheme);
    void saveThemeMode(nextTheme);
  };

  const handleSaveMonthlyBudget = async (cents: number | null) => {
    setMonthlyBudgetCents(cents);
    await saveMonthlyBudget(cents);
  };

  const handleSaveTripConfig = async (next: TripConfig) => {
    const config: TripConfig = { ...next, mainCurrencyCode: currencyCode };
    setTripConfig(config);
    await saveTripConfig(config);
  };

  const handleEndTrip = async () => {
    setTripConfig(null);
    setEditingExpense(null);
    await saveTripConfig(null);
  };

  const handleAddTemplate = async (
    tplInput: Omit<RecurringTemplate, 'id' | 'createdAt'>,
  ) => {
    const newTpl: RecurringTemplate = {
      ...tplInput,
      id: makeUniqueId('tpl'),
      createdAt: Date.now(),
    };
    await upsertRecurringTemplate(newTpl);
    setTemplates((prev) => [newTpl, ...prev]);
  };

  const handleSaveAsTemplate = async (
    amountCents: number,
    source: string,
    category: ExpenseCategory,
    note?: string,
  ) => {
    await handleAddTemplate({
      amountCents,
      source,
      category,
      note,
      autoLog: false,
      dayOfMonth: 1,
    });
  };

  const handleToggleTemplateAutoLog = async (tpl: RecurringTemplate) => {
    const updated: RecurringTemplate = {
      ...tpl,
      autoLog: !tpl.autoLog,
      dayOfMonth: tpl.dayOfMonth ?? 1,
    };
    await upsertRecurringTemplate(updated);
    setTemplates((prev) => prev.map((t) => (t.id === tpl.id ? updated : t)));
  };

  const handleLogTemplateNow = async (tpl: RecurringTemplate) => {
    await handleAddExpense(tpl.amountCents, tpl.source, todayIso, tpl.category, tpl.note);
  };

  const handleDeleteTemplate = async (id: string) => {
    await removeRecurringTemplate(id);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleExportCsv = async () => {
    if (expenses.length === 0) return;
    const csv = buildExpensesCsv(expenses, currencyCode);
    await exportTextFile(
      `pocket-ledger-${todayIso}.csv`,
      csv,
      'text/csv',
      'Export Pocket Ledger CSV',
    );
  };

  const handleExportJsonBackup = async () => {
    const json = buildBackupJson({
      currencyCode,
      monthlyBudgetCents,
      expenses,
      recurringTemplates: templates,
    });
    await exportTextFile(
      `pocket-ledger-backup-${todayIso}.json`,
      json,
      'application/json',
      'Save Pocket Ledger Backup',
    );
  };

  const handleImportBackup = async (
    backup: BackupPayload,
    mode: 'replace' | 'merge',
  ) => {
    if (mode === 'replace') {
      const savedExpenses = await replaceAllExpenses(backup.expenses);
      const savedTemplates = await replaceRecurringTemplates(backup.recurringTemplates);
      setExpenses(savedExpenses);
      setTemplates(savedTemplates);
      setCurrencyCode(backup.currencyCode);
      await saveSelectedCurrency(backup.currencyCode);
      setMonthlyBudgetCents(backup.monthlyBudgetCents);
      await saveMonthlyBudget(backup.monthlyBudgetCents);
      setEditingExpense(null);
      return;
    }

    const existingExpenseIds = new Set(expenses.map((e) => e.id));
    const mergedExpenses = sortExpensesDescending([
      ...expenses,
      ...backup.expenses.filter((e) => !existingExpenseIds.has(e.id)),
    ]);
    await replaceAllExpenses(mergedExpenses);
    setExpenses(mergedExpenses);

    const existingTemplateIds = new Set(templates.map((t) => t.id));
    const mergedTemplates = [
      ...templates,
      ...backup.recurringTemplates.filter((t) => !existingTemplateIds.has(t.id)),
    ];
    await replaceRecurringTemplates(mergedTemplates);
    setTemplates(mergedTemplates);
  };

  const currentMonthStats = useMemo(
    () => getMonthlyTotalCents(expenses, currentMonthKey),
    [expenses, currentMonthKey],
  );

  const previousMonthStats = useMemo(
    () => getMonthlyTotalCents(expenses, previousMonthKey),
    [expenses, previousMonthKey],
  );

  const allTimeTotalCents = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amountCents, 0),
    [expenses],
  );

  const monthlySummary = useMemo(
    () => buildMonthlySummary(expenses, currentMonthKey, graphRange),
    [expenses, currentMonthKey, graphRange],
  );

  const budgetStatus = useMemo(
    () => computeBudgetStatus(currentMonthStats.totalCents, monthlyBudgetCents, todayIso),
    [currentMonthStats.totalCents, monthlyBudgetCents, todayIso],
  );

  const safeToSpendCents = useMemo(
    () => (budgetStatus ? (budgetStatus.isOverBudget ? 0 : budgetStatus.dailyAllowanceCents) : 0),
    [budgetStatus],
  );

  useEffect(() => {
    void syncHomeWidget({
      monthLabel: formatMonthHeading(currentMonthKey),
      totalCents: currentMonthStats.totalCents,
      budgetCents: monthlyBudgetCents,
      currencyCode,
      count: currentMonthStats.count,
      safeToSpendCents,
    });
  }, [currentMonthKey, currentMonthStats.totalCents, currentMonthStats.count, monthlyBudgetCents, currencyCode, safeToSpendCents]);

  useEffect(() => {
    let isSubscribed = true;
    let subscription: { remove: () => Promise<void> } | null = null;

    const setupListener = async () => {
      try {
        const handle = await addQuickAddListener((event) => {
          if (!isSubscribed) return;
          const eventAmountCents = event?.amountCents ?? 0;
          const resolvedAmountCents =
            eventAmountCents > 0
              ? eventAmountCents
              : safeToSpendCents > 0
                ? safeToSpendCents
                : expenses[0]?.amountCents ?? 0;
          if (resolvedAmountCents <= 0) return;
          setQuickAdd({
            amountCents: resolvedAmountCents,
            date: todayIso,
            source: expenses[0]?.source ?? '',
          });
        });
        if (isSubscribed) {
          subscription = handle;
        }
      } catch {
        // Quick-add events are best-effort; ignore on unsupported platforms/web.
      }
    };

    void setupListener();

    return () => {
      isSubscribed = false;
      void subscription?.remove();
    };
  }, [expenses, safeToSpendCents, todayIso]);

  const visibleHistory = useMemo(
    () =>
      filterExpenses(expenses, {
        monthKey: selectedMonthKey,
        category: selectedCategory,
        merchantQuery: selectedMerchant,
        searchQuery,
      }),
    [expenses, selectedMonthKey, selectedCategory, selectedMerchant, searchQuery],
  );

  return (
    <div className="min-h-screen bg-[#F4F5F2] text-[#181A17] dark:bg-[#111411] dark:text-[#F2F4F0]">
      <header className="sticky top-0 z-30 border-b border-[#E2E5DF] bg-[#F4F5F2]/90 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:border-[#2D332D] dark:bg-[#111411]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={() => setIsDocsOpen(true)}
              aria-label="Open the documentation"
              aria-haspopup="dialog"
              title="Docs"
              className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823] lg:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
              <span>Docs</span>
            </button>
            <img
              src="/icon.svg"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 rounded-md"
              referrerPolicy="no-referrer"
            />
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#181A17] dark:text-[#F2F4F0]">
              Pocket Ledger
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823] whitespace-nowrap shrink-0">
              <span className="font-mono text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true">
                {selectedCurrency.symbol}
              </span>
              {selectedCurrency.symbol !== selectedCurrency.code && (
                <span aria-hidden="true">{selectedCurrency.code}</span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
              <label htmlFor="currency-select" className="sr-only">
                Currency
              </label>
              <select
                id="currency-select"
                aria-label="Currency"
                value={currencyCode}
                onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 dark:[color-scheme:dark]"
              >
                {SUPPORTED_CURRENCIES.map((currency) => (
                  <option key={currency.code} value={currency.code} className="bg-white text-[#181A17] dark:bg-[#1A1E1A] dark:text-[#F2F4F0]">
                    {currency.symbol === currency.code
                      ? `${currency.code} - ${currency.name}`
                      : `${currency.code} (${currency.symbol}) - ${currency.name}`}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#D5D9D0] bg-white text-[#181A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823] shrink-0"
            >
              {themeMode === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#5C6158]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsBackupModalOpen(true)}
              aria-label="Export and backup data"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D5D9D0] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
              <span className="hidden sm:inline">Backup</span>
            </button>

            <PWAInstallButton />
          </div>
        </div>

        <div className="mx-auto max-w-6xl pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-2 lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]">
          <div className="inline-flex rounded-lg border border-[#D5D9D0] bg-white p-0.5 dark:border-[#2D332D] dark:bg-[#1A1E1A]">
            <button
              type="button"
              onClick={() => setActiveTab('my-ledger')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'my-ledger'
                  ? 'bg-[#146C43] text-white'
                  : 'text-[#5C6158] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My ledger</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setActiveTab('trip');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'trip'
                  ? 'bg-[#146C43] text-white'
                  : 'text-[#5C6158] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
              }`}
            >
              <Plane className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trip</span>
              {tripConfig && (
                <span
                  className={`ml-0.5 hidden max-w-[9rem] truncate rounded px-1.5 py-0.5 text-[10px] sm:inline ${
                    activeTab === 'trip'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#ECEEE9] text-[#5C6158] dark:bg-[#232823] dark:text-[#9EA59A]'
                  }`}
                  title={tripConfig.name}
                >
                  {tripConfig.name}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shared')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'shared'
                  ? 'bg-[#146C43] text-white'
                  : 'text-[#5C6158] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:text-[#F2F4F0]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Shared devices</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:py-8 lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]">
        {loadError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#451B1B] dark:text-[#FCA5A5]"
          >
            {loadError}
          </div>
        )}

        {activeTab === 'shared' ? (
          <SharedDevicesTab
            myExpenses={expenses}
            myCurrencyCode={currencyCode}
            myMonthlyBudgetCents={monthlyBudgetCents}
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <div className="h-48 animate-pulse rounded-2xl border border-[#E2E5DF] bg-white dark:border-[#2D332D] dark:bg-[#1A1E1A]" />
              <div className="h-72 animate-pulse rounded-2xl border border-[#E2E5DF] bg-white dark:border-[#2D332D] dark:bg-[#1A1E1A]" />
            </div>
            <div className="space-y-6 lg:col-span-7">
              <div className="h-64 animate-pulse rounded-2xl border border-[#E2E5DF] bg-white dark:border-[#2D332D] dark:bg-[#1A1E1A]" />
              <div className="h-80 animate-pulse rounded-2xl border border-[#E2E5DF] bg-white dark:border-[#2D332D] dark:bg-[#1A1E1A]" />
            </div>
          </div>
        ) : activeTab === 'trip' ? (
          <TripTab
            tripConfig={tripConfig}
            mainCurrencyCode={currencyCode}
            expenses={expenses}
            defaultDate={todayIso}
            editingExpense={editingExpense}
            amountInputRef={amountInputRef}
            quickAdd={quickAdd}
            onSaveTripConfig={handleSaveTripConfig}
            onEndTrip={handleEndTrip}
            onAddExpense={handleAddTripExpense}
            onUpdateExpense={handleUpdateExpense}
            onCancelEdit={() => setEditingExpense(null)}
            onQuickLogTemplate={handleLogTemplateNow}
            onSaveAsTemplate={handleSaveAsTemplate}
            onOpenTemplatesModal={() => setIsTemplatesModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:sticky lg:top-[calc(5rem+env(safe-area-inset-top))] lg:col-span-5">
              <CurrentMonthCard
                currentMonthKey={currentMonthKey}
                todayIso={todayIso}
                currentMonthTotalCents={currentMonthStats.totalCents}
                currentMonthCount={currentMonthStats.count}
                previousMonthTotalCents={previousMonthStats.totalCents}
                allTimeTotalCents={allTimeTotalCents}
                allTimeCount={expenses.length}
                currencyCode={currencyCode}
                monthlyBudgetCents={monthlyBudgetCents}
                onSaveMonthlyBudget={handleSaveMonthlyBudget}
              />

              <ExpenseForm
                expenses={expenses}
                templates={templates}
                defaultDate={todayIso}
                currencyCode={currencyCode}
                editingExpense={editingExpense}
                amountInputRef={amountInputRef}
                onAddExpense={handleAddExpense}
                onUpdateExpense={handleUpdateExpense}
                onCancelEdit={() => setEditingExpense(null)}
                onQuickLogTemplate={handleLogTemplateNow}
                onSaveAsTemplate={handleSaveAsTemplate}
                onOpenTemplatesModal={() => setIsTemplatesModalOpen(true)}
                quickAdd={quickAdd}
              />
            </div>

            <div className="space-y-6 lg:col-span-7">
              <MonthlySummaryGraph
                expenses={expenses}
                months={monthlySummary}
                range={graphRange}
                currencyCode={currencyCode}
                onRangeChange={setGraphRange}
                selectedMonthKey={selectedMonthKey}
                onSelectMonth={setSelectedMonthKey}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                selectedMerchant={selectedMerchant}
                onSelectMerchant={setSelectedMerchant}
              />

              <ExpenseHistoryList
                expenses={visibleHistory}
                totalExpenseCount={expenses.length}
                selectedMonthKey={selectedMonthKey}
                selectedCategory={selectedCategory}
                selectedMerchant={selectedMerchant}
                searchQuery={searchQuery}
                todayIso={todayIso}
                currencyCode={currencyCode}
                editingExpenseId={editingExpense?.id ?? null}
                onSearchChange={setSearchQuery}
                onClearMonthFilter={() => setSelectedMonthKey(null)}
                onClearCategoryFilter={() => setSelectedCategory('all')}
                onClearMerchantFilter={() => setSelectedMerchant(null)}
                onClearAllFilters={() => {
                  setSelectedMonthKey(null);
                  setSelectedCategory('all');
                  setSelectedMerchant(null);
                  setSearchQuery('');
                }}
                onEditExpense={handleStartEditExpense}
                onDeleteExpense={handleDeleteExpense}
                onLoadSampleData={handleLoadSampleData}
              />
            </div>
          </div>
        )}
      </main>

      {deletedUndoExpense && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#2D332D] bg-[#181A17] px-4 py-2.5 text-xs text-white shadow-lg dark:border-[#3E463E] dark:bg-[#232823] lg:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <span className="truncate">
            Deleted {deletedUndoExpense.source || 'expense'} ·{' '}
            {formatCurrencyFromCents(deletedUndoExpense.amountCents, currencyCode)}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndoDelete}
              className="inline-flex items-center gap-1 rounded-lg bg-[#146C43] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0F5333]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => setDeletedUndoExpense(null)}
              aria-label="Dismiss undo notice"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9EA59A] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'my-ledger' && (
      <nav
        aria-label="Quick section navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-[#E2E5DF] bg-white/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-md dark:border-[#2D332D] dark:bg-[#1A1E1A]/95 lg:hidden"
      >
        <button
          type="button"
          onClick={() => scrollToSection('section-add', true)}
          className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#146C43] active:bg-[#ECEEE9] dark:text-[#4ADE80] dark:active:bg-[#232823]"
        >
          <PlusCircle className="h-5 w-5" aria-hidden="true" />
          <span>Add</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('section-graph')}
          className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#5C6158] active:bg-[#ECEEE9] dark:text-[#9EA59A] dark:active:bg-[#232823]"
        >
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
          <span>Summary</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('section-history')}
          className="flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#5C6158] active:bg-[#ECEEE9] dark:text-[#9EA59A] dark:active:bg-[#232823]"
        >
          <List className="h-5 w-5" aria-hidden="true" />
          <span>History</span>
        </button>
      </nav>
      )}

      <DataBackupModal
        isOpen={isBackupModalOpen}
        expenseCount={expenses.length}
        templateCount={templates.length}
        onClose={() => setIsBackupModalOpen(false)}
        onExportCsv={handleExportCsv}
        onExportJsonBackup={handleExportJsonBackup}
        onImportBackup={handleImportBackup}
      />

      <RecurringTemplatesModal
        isOpen={isTemplatesModalOpen}
        templates={templates}
        currencyCode={currencyCode}
        onClose={() => setIsTemplatesModalOpen(false)}
        onAddTemplate={handleAddTemplate}
        onToggleAutoLog={handleToggleTemplateAutoLog}
        onLogTemplateNow={handleLogTemplateNow}
        onDeleteTemplate={handleDeleteTemplate}
      />

      <OfflineIndicator />
    </div>
  );
}
