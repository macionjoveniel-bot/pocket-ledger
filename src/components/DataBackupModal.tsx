import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, FileJson, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { BackupPayload } from '../types/expense';
import { parseBackupPayload } from '../utils/expenseLogic';

interface DataBackupModalProps {
  isOpen: boolean;
  expenseCount: number;
  templateCount: number;
  onClose: () => void;
  onExportCsv: () => Promise<void>;
  onExportJsonBackup: () => Promise<void>;
  onImportBackup: (backup: BackupPayload, mode: 'replace' | 'merge') => Promise<void>;
}

export const DataBackupModal: React.FC<DataBackupModalProps> = ({
  isOpen,
  expenseCount,
  templateCount,
  onClose,
  onExportCsv,
  onExportJsonBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  if (!isOpen) {
    return null;
  }

  const isNative = Capacitor.isNativePlatform();

  const handleCsvClick = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    try {
      await onExportCsv();
      setStatusMessage(isNative ? 'CSV ready to save or share.' : 'CSV exported.');
    } catch {
      setErrorMessage('Could not export CSV file.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleJsonExportClick = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    try {
      await onExportJsonBackup();
      setStatusMessage(isNative ? 'JSON backup ready to save or share.' : 'JSON backup downloaded.');
    } catch {
      setErrorMessage('Could not export JSON backup.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    try {
      const text = await file.text();
      const parsed = parseBackupPayload(text);
      if (!parsed.valid) {
        setErrorMessage(parsed.error);
        return;
      }
      await onImportBackup(parsed.backup, importMode);
      setStatusMessage(
        `Imported ${parsed.backup.expenses.length} entries (${importMode === 'replace' ? 'replaced existing data' : 'merged with existing data'}).`,
      );
    } catch {
      setErrorMessage('Failed to read backup file.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-backup-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E5DF] bg-white p-5 shadow-xl sm:p-6 dark:border-[#2D332D] dark:bg-[#1A1E1A]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="data-backup-title"
              className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
            >
              Export &amp; Backup
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              {expenseCount} {expenseCount === 1 ? 'expense' : 'expenses'} · {templateCount}{' '}
              {templateCount === 1 ? 'template' : 'templates'} stored locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export and backup dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            disabled={isBusy || expenseCount === 0}
            onClick={handleCsvClick}
            className="flex w-full min-h-[46px] items-center justify-between rounded-xl border border-[#D5D9D0] bg-[#F8F9F7] px-4 py-3 text-left transition-colors hover:bg-[#ECEEE9] disabled:opacity-50 dark:border-[#2D332D] dark:bg-[#232823] dark:hover:bg-[#2C322C]"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet
                className="h-4 w-4 text-[#146C43] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                  {isNative ? 'Share / Save CSV' : 'Export CSV'}
                </p>
                <p className="text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                  Spreadsheet-ready table with dates, categories &amp; notes
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleJsonExportClick}
            className="flex w-full min-h-[46px] items-center justify-between rounded-xl border border-[#D5D9D0] bg-[#F8F9F7] px-4 py-3 text-left transition-colors hover:bg-[#ECEEE9] disabled:opacity-50 dark:border-[#2D332D] dark:bg-[#232823] dark:hover:bg-[#2C322C]"
          >
            <div className="flex items-center gap-3">
              <FileJson
                className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-[#181A17] dark:text-[#F2F4F0]">
                  {isNative ? 'Share / Save Full Backup (JSON)' : 'Download Full Backup (JSON)'}
                </p>
                <p className="text-[11px] text-[#5C6158] dark:text-[#9EA59A]">
                  Includes expenses, recurring templates, budget, currency &amp; trip
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
          </button>

          <div className="rounded-xl border border-[#ECEEE9] bg-[#F8F9F7] p-4 dark:border-[#2A302A] dark:bg-[#141714]">
            <p className="text-xs font-semibold text-[#181A17] dark:text-[#F2F4F0]">
              Restore from JSON Backup
            </p>
            <div className="mt-2 flex items-center gap-4 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="accent-[#146C43]"
                />
                <span>Merge with existing</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="accent-[#146C43]"
                />
                <span>Replace all data</span>
              </label>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="sr-only"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#D5D9D0] bg-white px-4 py-2 text-xs font-semibold text-[#181A17] transition-colors hover:bg-[#ECEEE9] disabled:opacity-50 dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Choose Backup File (.json)</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <p
            role="status"
            className="mt-3 text-xs font-medium text-[#146C43] dark:text-[#4ADE80]"
          >
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p
            role="alert"
            className="mt-3 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]"
          >
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
};
