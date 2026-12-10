import { useEffect, useRef } from 'react';
import {
  BookOpen,
  ChartColumn,
  Coins,
  HardDriveDownload,
  LayoutGrid,
  Pencil,
  Plane,
  PlusCircle,
  Repeat,
  Search,
  Sparkles,
  Users,
  Wallet,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';

interface DocsDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface Feature {
  icon: LucideIcon;
  title: string;
  body: string;
}

const FEATURES: Feature[] = [
  {
    icon: PlusCircle,
    title: 'Add an expense',
    body: 'Type the store, amount, category, date, and an optional note. Tap Save.',
  },
  {
    icon: Wallet,
    title: 'See your month',
    body: 'This month’s total, entries, all-time spend, and the average per entry.',
  },
  {
    icon: ChartColumn,
    title: 'Set a budget',
    body: 'Add a monthly budget to see how much you have used and what is safe to spend.',
  },
  {
    icon: Search,
    title: 'Find any entry',
    body: 'Search by store, category, or note. Filter by month, category, or merchant.',
  },
  {
    icon: Pencil,
    title: 'Edit or undo',
    body: 'Tap an entry to change it or delete it. Changed your mind? Use Undo.',
  },
  {
    icon: Repeat,
    title: 'Recurring bills',
    body: 'Save a bill as a template. Log it in one tap, or auto-add it on a chosen day.',
  },
  {
    icon: Sparkles,
    title: 'Smarter adding',
    body: 'Pocket Ledger remembers the category you use for a store and suggests it next time.',
  },
  {
    icon: Coins,
    title: 'Make it yours',
    body: 'Switch between currencies and light or dark mode anytime.',
  },
  {
    icon: Plane,
    title: 'Trip mode',
    body: 'Name a trip and pick its currency. When you’re online the exchange rate fills in automatically. Enter local prices; each one is converted into your main ledger.',
  },
  {
    icon: HardDriveDownload,
    title: 'Backup and restore',
    body: 'Export your data to CSV or JSON, then import it later. Merge or replace when restoring.',
  },
  {
    icon: Users,
    title: 'Shared devices',
    body: 'Link another device with a code to view its spending. Needs a cloud setup first.',
  },
  {
    icon: WifiOff,
    title: 'Use it anywhere',
    body: 'Install it as an app and keep working offline. Your data stays on your device.',
  },
  {
    icon: LayoutGrid,
    title: 'Home screen widget',
    body: 'On Android, add the widget to see this month’s spend and quick-add at a glance.',
  },
];

export function DocsDrawer({ open, onClose }: DocsDrawerProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !panel) return;

      const focusable = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    panel?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-xs transition-opacity duration-300 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        ref={panelRef}
        id="docs-drawer"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-title"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 left-0 z-50 flex w-[86%] max-w-sm flex-col border-r border-[#E2E5DF] bg-white shadow-2xl outline-none transition-transform duration-300 ease-out dark:border-[#2D332D] dark:bg-[#1A1E1A] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E5DF] p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] dark:border-[#2D332D]">
          <div>
            <h2
              id="docs-title"
              className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#181A17] dark:text-[#F2F4F0]"
            >
              <BookOpen className="h-5 w-5 text-[#146C43] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>Documentation</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6158] dark:text-[#9EA59A]">
              Everything Pocket Ledger can do, in plain words.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the guide"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5C6158] hover:bg-[#ECEEE9] hover:text-[#181A17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146C43] dark:text-[#9EA59A] dark:hover:bg-[#232823] dark:hover:text-[#F2F4F0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <ul className="space-y-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECF7F1] text-[#146C43] dark:bg-[#22995E]/15 dark:text-[#4ADE80]"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#181A17] dark:text-[#F2F4F0]">
                      {feature.title}
                    </h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-[#5C6158] dark:text-[#9EA59A]">
                      {feature.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[#E2E5DF] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 text-xs text-[#8E9489] dark:border-[#2D332D] dark:text-[#767D73]">
          Tip: tap outside the panel or press Esc to close.
        </div>
      </aside>
    </>
  );
}
