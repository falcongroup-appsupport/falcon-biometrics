import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarRange } from 'lucide-react';
import { StatCard } from '@/shared/ui/StatCard';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { ChartTooltip } from '@/modules/dashboard/components/ChartTooltip';
import { displayValue, formatDate, humanize } from '@/shared/utils/format';
import { useMonthlySummary } from '../hooks/useAttendance';

/** The monthly-summary response shape isn't in the spec: render numeric fields + any per-day array */
const findDays = (data) => {
  if (!data || typeof data !== 'object') return [];
  const candidate = Object.values(data).find(
    (v) => Array.isArray(v) && v.length && typeof v[0] === 'object' && ('attendanceDate' in v[0] || 'date' in v[0]),
  );
  return candidate ?? [];
};

export function MonthlySummaryPanel({ employeeId, month }) {
  const { data, isLoading, error, refetch } = useMonthlySummary(employeeId, month);

  const metrics = useMemo(
    () =>
      Object.entries(data ?? {}).filter(
        ([k, v]) => (typeof v === 'number' || typeof v === 'boolean') && !/id$/i.test(k),
      ),
    [data],
  );

  const days = useMemo(
    () =>
      findDays(data).map((d) => ({
        day: formatDate(d.attendanceDate ?? d.date, 'dd'),
        hours: Number(d.totalWorkingHours ?? (d.totalWorkingSeconds ?? 0) / 3600),
        label: formatDate(d.attendanceDate ?? d.date),
      })),
    [data],
  );

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load monthly summary" />;

  return (
    <div className="space-y-5">
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCard key={i} label="Loading" loading />
          ))}
        </div>
      ) : metrics.length ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(([k, v], i) => (
            <StatCard key={k} label={humanize(k)} value={displayValue(k, typeof v === 'number' ? Math.round(v * 10) / 10 : v)} accent={i === 0} />
          ))}
        </div>
      ) : (
        <EmptyState icon={CalendarRange} title="No monthly data" description="No attendance summary is available for this month." />
      )}

      {days.length > 0 && (
        <div>
          <p className="mb-3 text-xs font-medium text-ink-muted">Working hours per day</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: 'var(--surface-2)' }}
                  content={<ChartTooltip labelKey="label" format={(v) => `${Number(v).toFixed(1)} h`} />}
                />
                <Bar dataKey="hours" name="Working hours" fill="var(--series-in)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
