import { Fragment } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/shared/ui/Badge';
import { cn } from '@/shared/utils/cn';
import { displayCell } from '@/shared/export/exporters';
import { DAY_STATUS, totalsOf } from '../utils/buildReport';
import { totalsRow } from '../utils/reportColumns';

const BADGE_TONE = { success: 'success', danger: 'danger', info: 'info', muted: 'neutral', warning: 'warning', neutral: 'neutral' };
const isNumeric = (c) => ['number', 'duration', 'percent'].includes(c.type);

function Cell({ col, row, layout, statusMeta }) {
  if (col.key === 'employee') {
    return (
      <Link to={`/employees/${row.employeeId}`} className="font-medium text-ink hover:text-brand-700 hover:underline dark:hover:text-brand-300">
        {row.employee || '—'}
      </Link>
    );
  }
  if (col.key === 'statusLabel') {
    const s = statusMeta?.[row.status] ?? DAY_STATUS[row.status] ?? { label: row.statusLabel, tone: 'neutral' };
    return (
      <Badge tone={BADGE_TONE[s.tone]} dot>
        {s.label}
      </Badge>
    );
  }
  if (layout === 'summary' && col.key === 'absentDays') {
    return <span className={cn('font-semibold', row.absentDays > 0 ? 'text-red-600 dark:text-red-400' : 'text-ink-faint')}>{row.absentDays}</span>;
  }
  if (col.key === 'overtime' && row.overtime > 0) {
    return <span className="font-semibold text-emerald-800 dark:text-emerald-300">{displayCell(row.overtime, 'duration')}</span>;
  }
  if (col.key === 'note' && row.incomplete) {
    return <span className="font-medium text-red-600 dark:text-red-400">{row.note}</span>;
  }
  const text = displayCell(row[col.key], col.type);
  return text === '' ? <span className="text-ink-faint">—</span> : text;
}

/**
 * Report preview. Groups get a heading row and a subtotal row; at most `limit` data rows are drawn
 * (the files always contain every row).
 */
export function ReportTable({ cols, groups, layout, limit, statusMeta, groupSummary }) {
  let drawn = 0;
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const all = groups.flatMap((g) => g.rows);
  const grand = totalsRow(cols, all, layout);
  const grouped = groups.length > 0 && groups[0].label != null;

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {cols.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  'sticky top-0 z-[1] border-b border-line bg-surface-2/95 px-4 py-2.5 font-mono text-[11px] font-semibold tracking-wider whitespace-nowrap text-ink-muted uppercase backdrop-blur',
                  isNumeric(c) ? 'text-right' : 'text-left',
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => {
            if (drawn >= limit) return null;
            const rows = g.rows.slice(0, Math.max(0, limit - drawn));
            drawn += rows.length;
            const complete = rows.length === g.rows.length;
            const t = groupSummary ? null : totalsOf(g.rows, layout);
            const sums = totalsRow(cols, g.rows, layout);
            return (
              <Fragment key={g.key}>
                {grouped && (
                  <tr>
                    <th colSpan={cols.length} scope="colgroup" className="border-b border-line bg-brand-600/[0.06] px-4 py-2.5 text-left">
                      <span className="font-display text-sm font-semibold text-ink">{g.label}</span>
                      {g.sub && <span className="ml-2 text-xs text-ink-muted">{g.sub}</span>}
                      <span className="ml-3 font-mono text-[11px] text-ink-muted">
                        {groupSummary
                          ? groupSummary(g.rows)
                          : `${t.employees} employee${t.employees === 1 ? '' : 's'}${
                              layout === 'summary' ? ` · ${t.presentDays} present days · ${t.absentDays} absent days` : ` · ${t.present} present · ${t.absent} absent`
                            }`}
                      </span>
                    </th>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.key} className="hover:bg-surface-2/50">
                    {cols.map((c) => (
                      <td key={c.key} className={cn('border-b border-line px-4 py-2.5 whitespace-nowrap text-ink', isNumeric(c) && 'tabular text-right')}>
                        <Cell col={c} row={r} layout={layout} statusMeta={statusMeta} />
                      </td>
                    ))}
                  </tr>
                ))}
                {grouped && complete && g.rows.length > 1 && (
                  <tr className="bg-surface-2/40">
                    {cols.map((c, i) => (
                      <td key={c.key} className={cn('border-b border-line px-4 py-2 text-xs font-semibold whitespace-nowrap text-ink-muted', isNumeric(c) && 'tabular text-right')}>
                        {i === 0 ? 'Subtotal' : sums[c.key] != null ? displayCell(sums[c.key], c.type) : ''}
                      </td>
                    ))}
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        {total > 0 && limit >= total && (
          <tfoot>
            <tr className="bg-surface-2">
              {cols.map((c, i) => (
                <td key={c.key} className={cn('px-4 py-3 text-sm font-bold whitespace-nowrap text-ink', isNumeric(c) && 'tabular text-right')}>
                  {i === 0 ? 'Total' : grand[c.key] != null ? displayCell(grand[c.key], c.type) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
