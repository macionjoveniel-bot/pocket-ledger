import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';
import type { ThemeMode } from '../types/expense';

interface PocketLedgerExportPlugin {
  shareFile(options: {
    filename: string;
    content: string;
    mimeType: string;
    title: string;
  }): Promise<void>;
}

const PocketLedgerExport = registerPlugin<PocketLedgerExportPlugin>('PocketLedgerExport');

export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string,
  shareTitle: string,
): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    await PocketLedgerExport.shareFile({
      filename,
      content,
      mimeType,
      title: shareTitle,
    });
    return 'shared';
  }

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export async function syncSystemTheme(theme: ThemeMode): Promise<void> {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#111411' : '#F6F7F5');
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await SystemBars.setStyle({
        style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      });
    } catch {
      // Ignore if unavailable on older platforms
    }
  }
}
