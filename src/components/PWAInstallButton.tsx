import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (Capacitor.isNativePlatform() || isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#146C43] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0F5333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D8DCD4] bg-white px-3 py-1.5 text-xs font-medium text-[#181A17] transition-colors hover:bg-[#ECEEE9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] dark:hover:bg-[#232823] whitespace-nowrap shrink-0"
        >
          <Share className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#E5E7E3] bg-white p-6 shadow-lg dark:border-[#2D332D] dark:bg-[#1A1E1A]">
              <div className="flex items-start justify-between gap-4">
                <h2
                  id="ios-install-title"
                  className="text-base font-semibold text-[#181A17] dark:text-[#F2F4F0]"
                >
                  Install on Home Screen
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#5C6158] dark:text-[#9EA59A]">
                <li>1. Tap the Share button in your browser toolbar.</li>
                <li>2. Scroll down and select Add to Home Screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#181A17] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2C302A] dark:bg-[#146C43] dark:hover:bg-[#0F5333]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
