import { cn } from '@/shared/utils/cn';
import { initials } from '@/shared/utils/format';

export function Avatar({ name, className }) {
  return (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-zinc-900 font-display text-xs font-semibold text-white ring-2 ring-brand-600/30 dark:bg-zinc-800',
        className,
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** avatar: optional replacement for the initials circle (e.g. an attendance capture photo) */
export function PersonCell({ name, sub, avatar }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {avatar ?? <Avatar name={name} />}
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name || '—'}</p>
        {sub && <p className="truncate font-mono text-xs text-ink-faint">{sub}</p>}
      </div>
    </div>
  );
}
