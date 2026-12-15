import { motion } from 'framer-motion';
import { cn } from '@/shared/utils/cn';
import { Skeleton } from './Spinner';

export function StatCard({ label, value, hint, icon: Icon, accent = false, loading = false, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-line bg-surface p-4',
        accent && 'border-brand-600/40',
        className,
      )}
    >
      {accent && <span className="absolute inset-x-0 top-0 h-0.5 bg-brand-600" aria-hidden="true" />}
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        {Icon && <Icon className="size-4 text-ink-faint" aria-hidden="true" />}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-20" />
      ) : (
        <p className="tabular mt-2 font-display text-2xl font-semibold tracking-tight text-ink">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </motion.div>
  );
}
