import { cn } from '@/shared/utils/cn';

const TONES = {
  neutral: 'bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-300',
  success: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-400',
  warning: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-400',
  danger: 'bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-400',
  info: 'bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-400',
  brand: 'bg-brand-500/10 text-brand-700 ring-brand-500/25 dark:text-brand-300',
};

const DOTS = {
  neutral: 'bg-zinc-400',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
  brand: 'bg-brand-500',
};

export function Badge({ tone = 'neutral', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset',
        TONES[tone] ?? TONES.neutral,
        className,
      )}
    >
      {dot && <span className={cn('size-1.5 rounded-full', DOTS[tone] ?? DOTS.neutral)} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Badge driven by an enum map from shared/utils/enums */
export function EnumBadge({ map, value, dot = true }) {
  if (!value) return <span className="text-ink-faint">—</span>;
  const meta = map[value] ?? { label: value, tone: 'neutral' };
  return (
    <Badge tone={meta.tone} dot={dot}>
      {meta.label}
    </Badge>
  );
}
