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
  minWidth = 720,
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
      <table className="w-full border-separate border-spacing-0 text-left text-sm" style={{ minWidth }}>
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
                    'sticky top-0 border-b border-line bg-surface px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-ink-muted first:pl-5 last:pr-5',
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
                    <td key={c.key} className="border-b border-line px-4 py-4 first:pl-5 last:pr-5">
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
                      onRowClick && 'cursor-pointer hover:bg-surface-2/60',
                      highlightKey != null && String(highlightKey) === String(key) && 'bg-brand-600/[0.06]',
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'border-b border-line px-4 py-3.5 align-middle text-ink first:pl-5 last:pr-5',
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

/**
 * "Showing 1–10 of 24 records" · rows per page (when onSizeChange is given) · page buttons.
 */
export function Pagination({ page, totalPages, total, size, onChange, onSizeChange, sizes = [10, 20, 50], noun = 'records', className }) {
  if (!totalPages || totalPages <= 0) return null;
  const from = total ? page * size + 1 : 0;
  const to = Math.min(total, (page + 1) * size);

  const pages = [];
  const start = Math.max(0, Math.min(page - 2, totalPages - 5));
  for (let i = start; i < Math.min(totalPages, start + 5); i += 1) pages.push(i);

  const btn =
    'grid h-9 min-w-9 place-items-center rounded-lg border px-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none';

  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5', className)}>
      <p className="tabular text-sm text-ink-muted">
        Showing {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)} {noun}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {onSizeChange && (
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            Rows
            <select
              value={size}
              onChange={(e) => onSizeChange(Number(e.target.value))}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none"
            >
              {sizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex items-center gap-1">
          <button type="button" className={cn(btn, 'border-line bg-surface text-ink-muted hover:bg-surface-2')} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">
            <ChevronLeft className="size-4" />
          </button>
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onChange(p)}
              className={cn(btn, p === page ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-surface text-ink-muted hover:bg-surface-2')}
            >
              {p + 1}
            </button>
          ))}
          <button
            type="button"
            className={cn(btn, 'border-line bg-surface text-ink-muted hover:bg-surface-2')}
            disabled={page >= totalPages - 1}
            onClick={() => onChange(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}
