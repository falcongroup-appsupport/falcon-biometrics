import { Check } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

/** Single-select chip row that fills a text field; clicking the selected chip clears it */
export function QuickChips({ label, options, value, onPick, icon: Icon }) {
  const current = (value ?? '').trim().toLowerCase();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = current === option.toLowerCase();
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(selected ? '' : option)}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              'focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              selected
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-line bg-surface text-ink-muted hover:border-ink-faint hover:text-ink',
            )}
          >
            {selected ? <Check className="size-3" aria-hidden="true" /> : Icon && <Icon className="size-3" aria-hidden="true" />}
            {option}
          </button>
        );
      })}
    </div>
  );
}
