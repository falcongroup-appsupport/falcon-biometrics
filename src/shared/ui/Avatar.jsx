import { cn } from '@/shared/utils/cn';
import { initials } from '@/shared/utils/format';

/** Soft, warm tints — the same name always gets the same colour */
const TINTS = [
  'bg-brand-100 text-brand-800 ring-brand-600/20 dark:bg-brand-500/20 dark:text-brand-200',
  'bg-amber-100 text-amber-800 ring-amber-600/20 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-rose-100 text-rose-800 ring-rose-600/20 dark:bg-rose-500/20 dark:text-rose-200',
  'bg-sky-100 text-sky-800 ring-sky-600/20 dark:bg-sky-500/20 dark:text-sky-200',
  'bg-violet-100 text-violet-800 ring-violet-600/20 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-orange-100 text-orange-800 ring-orange-600/20 dark:bg-orange-500/20 dark:text-orange-200',
];

const tintFor = (name = '') => {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
};

export function Avatar({ name, className }) {
  return (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full font-display text-xs font-semibold ring-2',
        tintFor(name),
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
      {avatar ?? <Avatar name={name} className="size-9" />}
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name || '—'}</p>
        {sub && <p className="truncate font-mono text-xs text-ink-faint">{sub}</p>}
      </div>
    </div>
  );
}
