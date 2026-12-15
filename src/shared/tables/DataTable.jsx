import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { Skeleton } from '@/shared/ui/Spinner';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { formatNumber } from '@/shared/utils/format';

/**
 * columns: [{ key, header, cell?: (row) => node, className?, align?: 'right', sortable?: bool }]
 * sort: { by, direction: 'ASC' | 'DESC' } — controlled; backend does the sorting
 */
export function DataTable({
  columns,
  rows = [],
  loading,
  error,
  onRetry,
  rowKey = (r) => r.id,
  onRowClick,
  highlightKey,
  empty,
  sort,
  onSortChange,
  skeletonRows = 6,
}) {
  if (error) return <ErrorBanner error={error} onRetry={onRetry} className="m-4" />;

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr>
            {columns.map((col) => {
              const active = sort?.by === col.key;
              const Arrow = sort?.direction === 'ASC' ? ArrowUp : ArrowDown;
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={active ? (sort.direction === 'ASC' ? 'ascending' : 'descending') : undefined}
                  className={cn(
                    'sticky top-0 border-b border-line bg-surface-2/60 px-4 py-2.5 text-xs font-medium whitespace-nowrap text-ink-muted',
                    col.align === 'right' && 'text-right',
                    col.headerClassName,
                  )}
                >
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-ink"
                      onClick={() =>
                        onSortChange({
                          by: col.key,
                          direction: active && sort.direction === 'DESC' ? 'ASC' : 'DESC',
                        })
                      }
                    >
                      {col.header}
                      {active && <Arrow className="size-3" aria-hidden="true" />}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }).map((_, i) => (
                <tr key={`sk-${i}`}>
                  {columns.map((c) => (
                    <td key={c.key} className="border-b border-line px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-36" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => {
                const key = rowKey(row);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-surface-2/70',
                      highlightKey != null && String(highlightKey) === String(key) && 'bg-brand-600/5',
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'border-b border-line px-4 py-3 align-middle text-ink',
                          col.align === 'right' && 'text-right',
                          col.className,
                        )}
                      >
                        {col.cell ? col.cell(row) : (row[col.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                );
              })}
        </tbody>
      </table>
      {!loading && rows.length === 0 && (empty ?? <EmptyState title="No records found" description="Try adjusting the filters." />)}
    </div>
  );
}

export function Pagination({ page, totalPages, total, size, onChange, className }) {
  if (!totalPages || totalPages <= 0) return null;
  const from = page * size + 1;
  const to = Math.min(total, (page + 1) * size);

  const pages = [];
  const start = Math.max(0, Math.min(page - 2, totalPages - 5));
  for (let i = start; i < Math.min(totalPages, start + 5); i += 1) pages.push(i);

  const btn =
    'grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none';

  return (
    <nav
      aria-label="Pagination"
      className={cn('flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3', className)}
    >
      <p className="tabular text-xs text-ink-muted">
        Showing <span className="font-medium text-ink">{formatNumber(from)}</span>–
        <span className="font-medium text-ink">{formatNumber(to)}</span> of{' '}
        <span className="font-medium text-ink">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className={cn(btn, 'text-ink-muted hover:bg-surface-2')} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onChange(p)}
            className={cn(btn, p === page ? 'bg-brand-600 text-white' : 'text-ink-muted hover:bg-surface-2')}
          >
            {p + 1}
          </button>
        ))}
        <button
          type="button"
          className={cn(btn, 'text-ink-muted hover:bg-surface-2')}
          disabled={page >= totalPages - 1}
          onClick={() => onChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
