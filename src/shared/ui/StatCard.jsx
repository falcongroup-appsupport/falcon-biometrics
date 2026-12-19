import { motion } from 'framer-motion';
import { cn } from '@/shared/utils/cn';
import { Skeleton } from './Spinner';

/** Tints for the icon tile and the number */
export const STAT_TONES = {
  brand: { tile: 'bg-brand-600/10 text-brand-700 dark:text-brand-300', value: 'text-brand-700 dark:text-brand-300' },
  success: { tile: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300', value: 'text-emerald-700 dark:text-emerald-300' },
  danger: { tile: 'bg-red-500/10 text-red-600 dark:text-red-300', value: 'text-red-700 dark:text-red-300' },
  warning: { tile: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', value: 'text-amber-700 dark:text-amber-300' },
  info: { tile: 'bg-sky-500/12 text-sky-700 dark:text-sky-300', value: 'text-sky-700 dark:text-sky-300' },
  violet: { tile: 'bg-violet-500/12 text-violet-700 dark:text-violet-300', value: 'text-violet-700 dark:text-violet-300' },
  neutral: { tile: 'bg-zinc-500/10 text-ink-muted', value: 'text-ink' },
};

/**
 * Snapshot card: icon tile + mono tag on top, big number, label, divider, hint.
 * tone colours the tile and the number (brand | success | danger | warning | info | violet | neutral).
 * `accent` (legacy) = tone "brand".
 */
export function StatCard({ label, value, hint, icon: Icon, tone, tag, accent = false, loading = false, className, delay = 0, onClick }) {
  const t = STAT_TONES[tone ?? (accent ? 'brand' : 'neutral')] ?? STAT_TONES.neutral;
  const Comp = onClick ? motion.button : motion.div;
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-4 text-left shadow-[0_1px_2px_rgb(23_35_31/0.04)] sm:p-5',
        onClick && 'transition-colors hover:border-brand-500/40 focus-visible:ring-4 focus-visible:ring-brand-500/20 focus-visible:outline-none',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        {Icon ? (
          <span className={cn('grid size-9 place-items-center rounded-lg', t.tile)}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        ) : (
          <span />
        )}
        {tag && <span className="font-mono text-[11px] font-semibold tracking-widest text-ink-faint uppercase">{tag}</span>}
      </div>
      {loading ? (
        <Skeleton className="mt-4 h-8 w-20" />
      ) : (
        <p className={cn('tabular mt-3 truncate font-display text-[28px] leading-none font-bold tracking-tight', t.value)}>{value}</p>
      )}
      <p className="mt-2 truncate text-sm font-semibold text-ink">{label}</p>
      {hint && (
        <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
          {hint}
        </p>
      )}
    </Comp>
  );
}
