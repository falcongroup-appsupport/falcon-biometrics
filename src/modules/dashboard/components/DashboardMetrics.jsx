import { useMemo } from 'react';
import { Activity, LogIn, LogOut, UserCheck, UserX, Users } from 'lucide-react';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { displayValue, humanize, isPrimitive } from '@/shared/utils/format';

const ICONS = [
  [/absent/i, UserX],
  [/present|checkedin|attend/i, UserCheck],
  [/checkin/i, LogIn],
  [/checkout/i, LogOut],
  [/employee|total/i, Users],
];
const iconFor = (key) => ICONS.find(([re]) => re.test(key.replace(/[^a-z]/gi, '')))?.[1] ?? Activity;

/**
 * GET /api/attendance/dashboard — the response shape isn't documented, so:
 * numeric fields (top level and one nested object deep) → stat tiles,
 * arrays of objects (e.g. per-company / per-department rows) → breakdown tables.
 */
export function useDashboardShape(data) {
  return useMemo(() => {
    const metrics = [];
    const tables = [];
    if (!data || typeof data !== 'object') return { metrics, tables };

    Object.entries(data).forEach(([key, value]) => {
      if (typeof value === 'number' && !/id$/i.test(key)) metrics.push({ key, value });
      else if (Array.isArray(value) && value.length && typeof value[0] === 'object') tables.push({ key, rows: value });
      else if (value && typeof value === 'object' && !Array.isArray(value)) {
        Object.entries(value).forEach(([k, v]) => {
          if (typeof v === 'number' && !/id$/i.test(k)) metrics.push({ key: k, value: v, group: key });
        });
      }
    });
    return { metrics, tables };
  }, [data]);
}

export function DashboardMetrics({ query }) {
  const { data, isLoading, error, refetch } = query;
  const { metrics } = useDashboardShape(data);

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
        <StatCard
          key={`${m.group ?? ''}${m.key}`}
          label={humanize(m.key)}
          hint={m.group ? humanize(m.group) : undefined}
          value={displayValue(m.key, Math.round(m.value * 10) / 10)}
          icon={iconFor(m.key)}
          accent={i === 0}
        />
      ))}
    </div>
  );
}

export function DashboardBreakdowns({ data }) {
  const { tables } = useDashboardShape(data);
  if (!tables.length) return null;

  return tables.map(({ key, rows }) => {
    const cols = Object.keys(rows[0]).filter((k) => isPrimitive(rows[0][k]) && !/^id$|Id$/.test(k));
    return (
      <Card key={key} className="overflow-hidden">
        <CardHeader title={humanize(key)} description={`${rows.length} rows`} />
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c} className="border-b border-line bg-surface-2/60 px-4 py-2 text-xs font-medium whitespace-nowrap text-ink-muted">
                    {humanize(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.id ?? i}>
                  {cols.map((c) => (
                    <td key={c} className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink">
                      {displayValue(c, row[c])}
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
