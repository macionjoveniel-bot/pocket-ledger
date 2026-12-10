import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-40 inline-flex items-center gap-2 rounded-lg border border-[#D8DCD4] bg-white px-3 py-2 text-xs font-medium text-[#181A17] shadow-sm dark:border-[#2D332D] dark:bg-[#1A1E1A] dark:text-[#F2F4F0] lg:bottom-[calc(1.25rem+env(safe-area-inset-bottom))]"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#5C6158] dark:text-[#9EA59A]" aria-hidden="true" />
      <span>Offline mode · Saving locally</span>
    </div>
  );
};
