import { motion } from 'framer-motion';
import { useId } from 'react';
import { cn } from '@/shared/utils/cn';

/** Status filter tabs shown at the top of every list */
export function Tabs({ tabs, value, onChange, className }) {
  const layoutId = useId();
  return (
    <div
      role="tablist"
      className={cn('scrollbar-thin flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-[0_1px_2px_rgb(23_35_31/0.04)]', className)}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors',
              'focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              active ? 'text-white' : 'text-ink-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg bg-brand-600 shadow-sm shadow-brand-900/20"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{tab.label}</span>
            {tab.count != null && (
              <span
                className={cn(
                  'tabular relative rounded-md px-1.5 text-[11px]',
                  active ? 'bg-white/20 text-white' : 'bg-surface-2 text-ink-muted',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
