import { displayValue, humanize, isPrimitive } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';

/** Explicit rows: [{ label, value }] */
export function KeyValueGrid({ rows, columns = 2, className }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', columns === 2 ? 'sm:grid-cols-2' : 'grid-cols-1', className)}>
      {rows.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-medium text-ink-faint">{label}</dt>
          <dd className="mt-0.5 text-sm break-words text-ink">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Generic renderer for objects whose shape the API spec doesn't define.
 * `format` overrides the display of chosen keys, e.g. { approvedBy: (v) => nameOf(v) }.
 */
export function ObjectDetails({ data, exclude = [], columns = 2, format = {} }) {
  if (!data || typeof data !== 'object') return null;
  const rows = Object.entries(data)
    .filter(([k, v]) => !exclude.includes(k) && isPrimitive(v))
    .map(([k, v]) => ({ label: humanize(k), value: format[k] ? format[k](v) : displayValue(k, v) }));
  return <KeyValueGrid rows={rows} columns={columns} />;
}
