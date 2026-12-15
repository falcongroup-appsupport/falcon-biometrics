import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/shared/utils/cn';
import { getErrorMessage } from '@/shared/api/apiUtils';

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-ink-faint">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display text-sm font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error, onRetry, title = 'Could not load data', className }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm',
        className,
      )}
    >
      <AlertTriangle className="size-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        <p className="text-ink-muted">{getErrorMessage(error)}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" icon={RotateCw} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
