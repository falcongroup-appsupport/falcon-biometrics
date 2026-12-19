import { cn } from '@/shared/utils/cn';

export function Card({ className, children, ...props }) {
  return (
    <section className={cn('rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgb(23_35_31/0.04)]', className)} {...props}>
      {children}
    </section>
  );
}

/** Small mono chip, e.g. "Daily records" in a card header */
export function Chip({ children, className }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border border-line bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink', className)}>
      {children}
    </span>
  );
}

/**
 * Card title row: tinted icon tile, title + description, and on the right either `chip` (mono label) or `actions`.
 */
export function CardHeader({ title, description, icon: Icon, actions, chip, className }) {
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-600/10 text-brand-700 dark:text-brand-300">
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
        </div>
      </div>
      {(actions || chip) && (
        <div className="flex flex-wrap items-center gap-2">
          {chip && <Chip>{chip}</Chip>}
          {actions}
        </div>
      )}
    </header>
  );
}

export function CardBody({ className, children }) {
  return <div className={cn('p-5', className)}>{children}</div>;
}
