import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { CurrencyCode, Expense } from '../types/expense';
import type { SharedSnapshot, WatchedDevice } from '../types/shared';
import {
  addWatchedDevice,
  fetchSnapshotOnce,
  getDeviceName,
  getOrCreateShareCode,
  getShareEnabled,
  isFirebaseConfigured,
  loadWatchedDevices,
  publishSnapshot,
  removeWatchedDevice,
  renameWatchedDevice,
  setDeviceName,
  setShareEnabled,
  subscribeToSnapshot,
  unpublishSnapshot,
} from '../db/shareStore';
import {
  buildCategoryBreakdown,
  buildMerchantBreakdown,
  buildMonthlySummary,
  formatCurrencyFromCents,
  formatDisplayDate,
  formatMonthHeading,
  getCategoryMeta,
  getLocalTodayIso,
  getMonthKey,
  getMonthlyTotalCents,
} from '../utils/expenseLogic';

interface SharedDevicesTabProps {
  myExpenses: Expense[];
  myCurrencyCode: CurrencyCode;
  myMonthlyBudgetCents: number | null;
}

export const SharedDevicesTab: React.FC<SharedDevicesTabProps> = ({
  myExpenses,
  myCurrencyCode,
  myMonthlyBudgetCents,
}) => {
  const firebaseReady = isFirebaseConfigured();
  const [myCode] = useState<string>(() => getOrCreateShareCode());
  const [sharingEnabled, setSharingEnabled] = useState<boolean>(() => getShareEnabled());
  const [deviceName, setDeviceNameState] = useState<string>(() => getDeviceName());
  const [watched, setWatched] = useState<WatchedDevice[]>(() => loadWatchedDevices());
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<SharedSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [publishStatus, setPublishStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [publishError, setPublishError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Subscribe to active device
  useEffect(() => {
    if (!activeCode || !firebaseReady) {
      setSnapshot(null);
      return;
    }
    setSnapshotLoading(true);
    setSnapshotError(null);
    const unsub = subscribeToSnapshot(
      activeCode,
      (data) => {
        setSnapshot(data);
        setSnapshotLoading(false);
        if (!data) {
          setSnapshotError('No data found for this code. The device may not be sharing yet.');
        }
      },
      (err) => {
        setSnapshotError(err.message);
        setSnapshotLoading(false);
      },
    );
    return () => {
      if (unsub) unsub();
    };
  }, [activeCode, firebaseReady]);

  // Auto-publish when enabled and local data changes
  useEffect(() => {
    if (!sharingEnabled || !firebaseReady) return;
    let cancelled = false;
    const doPublish = async () => {
      setPublishStatus('saving');
      setPublishError(null);
      try {
        await publishSnapshot({
          code: myCode,
          deviceName,
          currencyCode: myCurrencyCode,
          monthlyBudgetCents: myMonthlyBudgetCents,
          expenses: myExpenses,
        });
        if (!cancelled) {
          setPublishStatus('saved');
          setTimeout(() => {
            if (!cancelled) setPublishStatus('idle');
          }, 1500);
        }
      } catch (err: any) {
        if (!cancelled) {
          setPublishStatus('error');
          setPublishError(err?.message || 'Failed to sync.');
        }
      }
    };
    void doPublish();
    return () => {
      cancelled = true;
    };
  }, [sharingEnabled, firebaseReady, myCode, deviceName, myCurrencyCode, myMonthlyBudgetCents, myExpenses]);

  const handleToggleSharing = async () => {
    const next = !sharingEnabled;
    setSharingEnabled(next);
    setShareEnabled(next);
    if (!next && firebaseReady) {
      try {
        await unpublishSnapshot(myCode);
      } catch {
        // ignore
      }
    }
  };

  const handleSaveDeviceName = () => {
    const clean = deviceName.trim().slice(0, 24) || 'My device';
    setDeviceNameState(clean);
    setDeviceName(clean);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = myCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const code = newCode.trim();
    if (!/^\d{5}$/.test(code)) {
      setAddError('Enter a valid 5-digit code.');
      return;
    }
    if (code === myCode) {
      setAddError('That is your own code.');
      return;
    }
    if (watched.some((d) => d.code === code)) {
      setAddError('This device is already added.');
      return;
    }
    const label = newLabel.trim().slice(0, 32) || `Device ${code}`;
    const next = addWatchedDevice(code, label);
    setWatched(next);
    setNewCode('');
    setNewLabel('');
    setActiveCode(code);
  };

  const handleRemoveDevice = (code: string) => {
    const next = removeWatchedDevice(code);
    setWatched(next);
    if (activeCode === code) {
      setActiveCode(null);
      setSnapshot(null);
    }
  };

  const handleRename = (code: string) => {
    const current = watched.find((d) => d.code === code);
    const nextLabel = window.prompt('Device name', current?.label || `Device ${code}`);
    if (nextLabel === null) return;
    setWatched(renameWatchedDevice(code, nextLabel));
  };

  const handleManualRefresh = async () => {
    if (!activeCode) return;
    setSnapshotLoading(true);
    setSnapshotError(null);
    try {
      const data = await fetchSnapshotOnce(activeCode);
      setSnapshot(data);
      if (!data) setSnapshotError('No data found for this code. The device may not be sharing yet.');
    } catch (err: any) {
      setSnapshotError(err?.message || 'Failed to fetch.');
    } finally {
      setSnapshotLoading(false);
    }
  };

  const activeDevice = watched.find((d) => d.code === activeCode) || null;

  return (
    <div className="space-y-6">
      {!firebaseReady && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-medium">Cloud sync not configured</p>
          <p className="mt-1 text-xs opacity-90">
            To enable device-to-device viewing, add your Firebase config to a <code className="font-mono">.env</code> file
            (see <code className="font-mono">.env.example</code>). Required keys: <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{' '}
            <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code>, <code className="font-mono">VITE_FIREBASE_APP_ID</code> (and the other standard Firebase web keys).
            This feature uses Firestore to share a read-only snapshot.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: my sharing + add device */}
        <div className="space-y-6 lg:col-span-5">
          {/* My sharing code */}
          <section className="rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]">Share my data</h2>
                <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
                  Let another device view your data with a 5-digit code. View-only.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleSharing}
                disabled={!firebaseReady}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] disabled:opacity-50 ${
                  sharingEnabled ? 'bg-[#146C43]' : 'bg-[#D5D9D0] dark:bg-[#3E463E]'
                }`}
                aria-pressed={sharingEnabled}
                aria-label="Toggle sharing"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    sharingEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-[#F4F5F2] px-4 py-4 dark:bg-[#111411]">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">
                Your code
              </p>
              <div className="mt-2 flex items-center gap-3">
                <span className="font-mono text-3xl font-bold tracking-[0.25em] text-[#181A17] dark:text-[#F2F4F0]">
                  {myCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181A17] hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#146C43]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                {sharingEnabled
                  ? publishStatus === 'saving'
                    ? 'Syncing…'
                    : publishStatus === 'error'
                      ? `Could not sync: ${publishError || 'Check your connection / Firestore rules.'}`
                      : publishStatus === 'saved'
                        ? 'Synced. Your latest data is available to anyone with this code.'
                        : 'Sharing is on. Your latest data is available to anyone with this code.'
                  : 'Sharing is off. Turn it on to let others view your data.'}
              </p>
            </div>

            <div className="mt-4">
              <label htmlFor="my-device-name" className="block text-xs font-medium text-[#5C6158] dark:text-[#9EA59A]">
                Device name (shown to viewers)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="my-device-name"
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceNameState(e.target.value.slice(0, 24))}
                  onBlur={handleSaveDeviceName}
                  maxLength={24}
                  placeholder="e.g. My phone"
                  className="min-h-[40px] flex-1 rounded-lg border border-[#D5D9D0] bg-white px-3 py-2 text-sm text-[#181A17] placeholder:text-[#9CA39A] focus:border-[#146C43] focus:outline-none focus:ring-2 focus:ring-[#146C43]/20 dark:border-[#2D332D] dark:bg-[#111411] dark:text-[#F2F4F0]"
                />
              </div>
            </div>
          </section>

          {/* Add a device */}
          <section className="rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]">
            <h2 className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]">Add a device</h2>
            <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              Enter the 5-digit code from the other device to view its data.
            </p>
            <form onSubmit={handleAddDevice} className="mt-4 space-y-3">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="watch-code" className="sr-only">Device code</label>
                  <input
                    id="watch-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={5}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    placeholder="12345"
                    className="min-h-[42px] w-full rounded-lg border border-[#D5D9D0] bg-white px-3 py-2 font-mono text-base tracking-[0.2em] text-[#181A17] placeholder:text-[#9CA39A] focus:border-[#146C43] focus:outline-none focus:ring-2 focus:ring-[#146C43]/20 dark:border-[#2D332D] dark:bg-[#111411] dark:text-[#F2F4F0]"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor="watch-label" className="sr-only">Label (optional)</label>
                  <input
                    id="watch-label"
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value.slice(0, 32))}
                    placeholder="Label (optional)"
                    className="min-h-[42px] w-full rounded-lg border border-[#D5D9D0] bg-white px-3 py-2 text-sm text-[#181A17] placeholder:text-[#9CA39A] focus:border-[#146C43] focus:outline-none focus:ring-2 focus:ring-[#146C43]/20 dark:border-[#2D332D] dark:bg-[#111411] dark:text-[#F2F4F0]"
                  />
                </div>
              </div>
              {addError && <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{addError}</p>}
              <button
                type="submit"
                disabled={!firebaseReady}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#146C43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F5333] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Add device</span>
              </button>
            </form>

            {watched.length > 0 && (
              <ul className="mt-5 divide-y divide-[#E2E5DF] rounded-xl border border-[#E2E5DF] dark:divide-[#2D332D] dark:border-[#2D332D]">
                {watched.map((d) => (
                  <li key={d.code} className={`flex items-center gap-2 px-3 py-2.5 ${activeCode === d.code ? 'bg-[#F0FAF5] dark:bg-[#132A1C]' : ''}`}>
                    <button
                      type="button"
                      onClick={() => setActiveCode(d.code)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ECEEE9] text-xs font-semibold text-[#5C6158] dark:bg-[#232823] dark:text-[#9EA59A]">
                        <Eye className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">{d.label}</span>
                        <span className="block font-mono text-[11px] text-[#5C6158] dark:text-[#9EA59A]">Code {d.code}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRename(d.code)}
                      className="rounded-md px-2 py-1 text-[11px] text-[#5C6158] hover:bg-[#ECEEE9] dark:text-[#9EA59A] dark:hover:bg-[#232823]"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDevice(d.code)}
                      aria-label={`Remove ${d.label}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA39A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] dark:hover:bg-[#3B1A1A] dark:hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: viewer */}
        <div className="lg:col-span-7">
          <section className="rounded-2xl border border-[#E2E5DF] bg-white p-5 sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A] min-h-[320px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]">
                  {activeDevice ? activeDevice.label : 'Device view'}
                </h2>
                <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
                  {activeDevice
                    ? `Viewing code ${activeDevice.code} · read-only`
                    : 'Select a device from the list to view its data.'}
                </p>
              </div>
              {activeDevice && (
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5D9D0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181A17] hover:bg-[#ECEEE9] dark:border-[#2D332D] dark:bg-[#111411] dark:text-[#F2F4F0] dark:hover:bg-[#232823]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${snapshotLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {!activeDevice && (
              <div className="flex flex-col items-center justify-center py-16 text-center text-[#5C6158] dark:text-[#9EA59A]">
                <Link2 className="h-10 w-10 mb-3 opacity-40" />
                <p className="text-sm">No device selected.</p>
                <p className="mt-1 text-xs">Add a device code on the left, then pick it to see their expenses.</p>
              </div>
            )}

            {activeDevice && snapshotLoading && !snapshot && (
              <div className="py-16 text-center text-sm text-[#5C6158] dark:text-[#9EA59A]">Loading…</div>
            )}

            {activeDevice && snapshotError && !snapshot && (
              <div className="mt-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#451B1B] dark:text-[#FCA5A5]">
                <div className="flex items-start gap-2">
                  <WifiOff className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{snapshotError}</span>
                </div>
              </div>
            )}

            {activeDevice && snapshot && (
              <SnapshotView snapshot={snapshot} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const SnapshotView: React.FC<{ snapshot: SharedSnapshot }> = ({ snapshot }) => {
  const todayIso = getLocalTodayIso();
  const currentMonthKey = getMonthKey(todayIso);
  const prevMonthKey = (() => {
    const [y, m] = currentMonthKey.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  })();

  const current = getMonthlyTotalCents(snapshot.expenses, currentMonthKey);
  const prev = getMonthlyTotalCents(snapshot.expenses, prevMonthKey);
  const allTime = snapshot.expenses.reduce((s, e) => s + e.amountCents, 0);
  const categoryBreakdown = useMemo(() => buildCategoryBreakdown(snapshot.expenses.filter(e => getMonthKey(e.date) === currentMonthKey)), [snapshot.expenses, currentMonthKey]);
  const topMerchants = useMemo(() => buildMerchantBreakdown(snapshot.expenses.filter(e => getMonthKey(e.date) === currentMonthKey), 5), [snapshot.expenses, currentMonthKey]);
  const recent = useMemo(() => [...snapshot.expenses].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date > b.date ? -1 : 1)).slice(0, 10), [snapshot.expenses]);
  const monthly = useMemo(() => buildMonthlySummary(snapshot.expenses, currentMonthKey, '6m'), [snapshot.expenses, currentMonthKey]);
  const maxMonth = Math.max(1, ...monthly.map(m => m.totalCents));
  const currencyCode = (snapshot.currencyCode as CurrencyCode) || 'AED';

  return (
    <div className="mt-5 space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C6158] dark:text-[#9EA59A]">
        <span>From: <span className="font-medium text-[#181A17] dark:text-[#F2F4F0]">{snapshot.deviceName}</span></span>
        <span>Updated: <span className="font-medium text-[#181A17] dark:text-[#F2F4F0]">{snapshot.updatedAt ? new Date(snapshot.updatedAt).toLocaleString() : '—'}</span></span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF7F1] px-2 py-0.5 text-[10px] font-semibold text-[#146C43] dark:bg-[#153B28] dark:text-[#4ADE80]">Read-only</span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-[#F4F5F2] px-3 py-3 dark:bg-[#111411]">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">This month</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#181A17] dark:text-[#F2F4F0]">{formatCurrencyFromCents(current.totalCents, currencyCode)}</p>
          <p className="text-[10px] text-[#5C6158] dark:text-[#9EA59A]">{current.count} entries</p>
        </div>
        <div className="rounded-xl bg-[#F4F5F2] px-3 py-3 dark:bg-[#111411]">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">Last month</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#181A17] dark:text-[#F2F4F0]">{formatCurrencyFromCents(prev.totalCents, currencyCode)}</p>
          <p className="text-[10px] text-[#5C6158] dark:text-[#9EA59A]">{prev.count} entries</p>
        </div>
        <div className="rounded-xl bg-[#F4F5F2] px-3 py-3 dark:bg-[#111411]">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">All time</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#181A17] dark:text-[#F2F4F0]">{formatCurrencyFromCents(allTime, currencyCode)}</p>
          <p className="text-[10px] text-[#5C6158] dark:text-[#9EA59A]">{snapshot.expenses.length} entries</p>
        </div>
        <div className="rounded-xl bg-[#F4F5F2] px-3 py-3 dark:bg-[#111411]">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">Budget</p>
          <p className="mt-1 font-mono text-lg font-semibold text-[#181A17] dark:text-[#F2F4F0]">
            {snapshot.monthlyBudgetCents ? formatCurrencyFromCents(snapshot.monthlyBudgetCents, currencyCode) : '—'}
          </p>
          <p className="text-[10px] text-[#5C6158] dark:text-[#9EA59A]">monthly</p>
        </div>
      </div>

      {/* Mini trend */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">Last 6 months</h3>
        <div className="mt-3 flex items-end gap-2 h-28">
          {monthly.map((m) => {
            const h = Math.max(4, Math.round((m.totalCents / maxMonth) * 100));
            return (
              <div key={m.monthKey} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full flex items-end justify-center" style={{ height: 88 }}>
                  <div
                    className={`w-full max-w-[28px] rounded-t-md ${m.isCurrentMonth ? 'bg-[#146C43] dark:bg-[#22995E]' : 'bg-[#D5D9D0] dark:bg-[#3E463E]'}`}
                    style={{ height: `${h}%` }}
                    title={`${m.label}: ${formatCurrencyFromCents(m.totalCents, currencyCode)}`}
                  />
                </div>
                <span className="text-[9px] text-[#5C6158] dark:text-[#9EA59A]">{m.shortLabel}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">This month by category</h3>
          {categoryBreakdown.length === 0 ? (
            <p className="mt-3 text-xs text-[#5C6158] dark:text-[#9EA59A]">No data.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {categoryBreakdown.map((c) => (
                <li key={c.category} className="flex items-center gap-2 text-xs">
                  <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.colorHex }} />
                  <span className="flex-1 truncate text-[#181A17] dark:text-[#F2F4F0]">{c.label}</span>
                  <span className="font-mono text-[#5C6158] dark:text-[#9EA59A] tabular-nums">{formatCurrencyFromCents(c.totalCents, currencyCode)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">Top merchants (this month)</h3>
          {topMerchants.length === 0 ? (
            <p className="mt-3 text-xs text-[#5C6158] dark:text-[#9EA59A]">No data.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {topMerchants.map((m) => (
                <li key={m.source} className="flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate text-[#181A17] dark:text-[#F2F4F0]">{m.source}</span>
                  <span className="font-mono text-[#5C6158] dark:text-[#9EA59A] tabular-nums">{formatCurrencyFromCents(m.totalCents, currencyCode)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6158] dark:text-[#9EA59A]">Recent entries</h3>
        {recent.length === 0 ? (
          <p className="mt-3 text-xs text-[#5C6158] dark:text-[#9EA59A]">No entries.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#E2E5DF] rounded-xl border border-[#E2E5DF] dark:divide-[#2D332D] dark:border-[#2D332D]">
            {recent.map((e) => {
              const cat = getCategoryMeta(e.category);
              return (
                <li key={e.id} className="flex items-center gap-3 px-3 py-2.5 text-xs">
                  <span className="w-20 shrink-0 text-[#5C6158] dark:text-[#9EA59A]">{formatDisplayDate(e.date)}</span>
                  <span className="min-w-0 flex-1 truncate text-[#181A17] dark:text-[#F2F4F0]">
                    {e.source || 'Expense'}
                    <span className="ml-2 text-[10px] text-[#9CA39A]">{cat.label}</span>
                  </span>
                  <span className="font-mono font-medium text-[#181A17] dark:text-[#F2F4F0] tabular-nums">
                    {formatCurrencyFromCents(e.amountCents, currencyCode)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
