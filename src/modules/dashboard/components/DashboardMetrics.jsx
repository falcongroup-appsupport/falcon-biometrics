import { useMemo } from 'react';
import { Activity, Clock3, LogIn, LogOut, UserCheck, UserX, Users } from 'lucide-react';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { displayValue, formatDuration, formatHours, humanize, isPrimitive } from '@/shared/utils/format';
import { extractMetrics, extractTables } from '@/shared/utils/metrics';

const ICONS = [
  [/absent/i, UserX],
  [/present|checkedin|attend/i, UserCheck],
  [/checkin/i, LogIn],
  [/checkout/i, LogOut],
  [/hour|second|working|break|elapsed/i, Clock3],
  [/employee|total/i, Users],
];
const iconFor = (key) => ICONS.find(([re]) => re.test(key.replace(/[^a-z]/gi, '')))?.[1] ?? Activity;

/**
 * GET /attendance/dashboard (12.1–12.4). Its body isn't in the spec, so values are read by convention:
 * counts and durations (incl. "3h 42m" strings) → tiles; arrays of rows → breakdown tables.
 */
export function DashboardMetrics({ query }) {
  const { data, isLoading, error, refetch } = query;
  const metrics = useMemo(() => extractMetrics(data), [data]);

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load dashboard metrics" />;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <StatCard key={i} label="Loading" loading />
        ))}
      </div>
    );
  }

  if (!metrics.length) return null;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {metrics.map((m, i) => (
        <StatCard key={m.key} label={m.label} hint={m.group} value={m.value} icon={iconFor(m.key)} accent={i === 0} />
      ))}
    </div>
  );
}

/** Table cell for a breakdown row, using the same Hours/Seconds rules as the tiles */
const cellValue = (key, row) => {
  const v = row[key];
  if (/Hours$/.test(key)) return formatHours(v, row[`${key.slice(0, -5)}Seconds`]);
  if (/Seconds$/.test(key) && typeof v === 'number') return formatDuration(v);
  return displayValue(key, v);
};

export function DashboardBreakdowns({ data }) {
  const tables = useMemo(() => extractTables(data), [data]);
  if (!tables.length) return null;

  return tables.map(({ key, rows }) => {
    const sample = rows[0];
    const cols = Object.keys(sample).filter(
      (k) =>
        isPrimitive(sample[k]) &&
        !/^id$|Id$/.test(k) &&
        !(/Seconds$/.test(k) && `${k.slice(0, -7)}Hours` in sample),
    );
    return (
      <Card key={key} className="overflow-hidden">
        <CardHeader title={humanize(key)} description={`${rows.length} rows`} />
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c} className="border-b border-line bg-surface-2/60 px-4 py-2 text-xs font-medium whitespace-nowrap text-ink-muted">
                    {humanize(c.replace(/Hours$/, ''))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.id ?? i}>
                  {cols.map((c) => (
                    <td key={c} className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink">
                      {cellValue(c, row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    );
  });
}
