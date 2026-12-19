import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export function Spinner({ className }) {
  return <Loader2 className={cn('size-5 animate-spin text-brand-600', className)} aria-hidden="true" />;
}

export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="grid min-h-full place-items-center bg-canvas" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-ink-muted">
        <Spinner />
        {label}
      </div>
    </div>
  );
}

export function Skeleton({ className, style }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-2', className)} style={style} aria-hidden="true" />;
}
