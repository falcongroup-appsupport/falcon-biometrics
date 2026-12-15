import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarRange, ChevronRight } from 'lucide-react';
import { StatCard } from '@/shared/ui/StatCard';
import { Badge } from '@/shared/ui/Badge';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { ChartTooltip } from '@/modules/dashboard/components/ChartTooltip';
import { formatDate, formatDuration, formatHours, formatTime } from '@/shared/utils/format';
import { extractMetrics, extractTables } from '@/shared/utils/metrics';
import { useMonthlySummary } from '../hooks/useAttendance';

const dayDate = (d) => d.attendanceDate ?? d.date ?? null;
const daySeconds = (d) => {
  if (typeof d.totalWorkingSeconds === 'number') return d.totalWorkingSeconds;
  if (typeof d.totalWorkingHours === 'number') return d.totalWorkingHours * 3600;
  return 0;
};

/** The per-day rows of the monthly summary: the first array whose rows carry a date */
const findDays = (data) =>
  extractTables(data).find(({ rows }) => rows.some((r) => dayDate(r)))?.rows.filter((r) => dayDate(r)) ?? [];

/**
 * GET /attendance/employees/{id}/monthly-summary (11.3).
 * Totals → tiles (hours strings shown as sent); per-day rows → chart + table.
 * onOpenDay(date) switches to that day's daily summary.
 */
export function MonthlySummaryPanel({ employeeId, month, onOpenDay }) {
  const { data, isLoading, error, refetch } = useMonthlySummary(employeeId, month);

  const metrics = useMemo(() => extractMetrics(data), [data]);
  const days = useMemo(
    () => findDays(data).slice().sort((a, b) => String(dayDate(a)).localeCompare(String(dayDate(b)))),
    [data],
  );
  const chart = useMemo(
    () =>
      days.map((d) => ({
        day: formatDate(dayDate(d), 'dd'),
        label: formatDate(dayDate(d), 'EEE, dd MMM'),
        hours: Math.round((daySeconds(d) / 3600) * 10) / 10,
      })),
    [days],
  );

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load monthly summary" />;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCard key={i} label="Loading" loading />
        ))}
      </div>
    );
  }

  if (!metrics.length && !days.length) {
    return (
      <EmptyState
        icon={CalendarRange}
        title="No attendance this month"
        description={`Nothing was recorded in ${formatDate(`${month}-01`, 'MMMM yyyy')}.`}
      />
    );
  }

  return (
    <div className="space-y-6">
      {metrics.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((m, i) => (
            <StatCard key={m.key} label={m.label} hint={m.group} value={m.value} accent={i === 0} />
          ))}
        </div>
      )}

      {chart.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-ink">Hours worked per day</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} unit="h" />
                <Tooltip
                  cursor={{ fill: 'var(--surface-2)' }}
                  content={<ChartTooltip labelKey="label" format={(v) => formatDuration(Number(v) * 3600)} />}
                />
                <Bar dataKey="hours" name="Worked" fill="var(--color-brand-600)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {days.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="text-xs text-ink-muted">
                  {['Day', 'Worked', 'Break', 'Start', 'Finish', ''].map((h) => (
                    <th key={h || 'go'} className="border-b border-line bg-surface-2/60 px-4 py-2.5 font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((d) => {
                  const date = dayDate(d);
                  return (
                    <tr
                      key={date}
                      onClick={onOpenDay ? () => onOpenDay(String(date).slice(0, 10)) : undefined}
                      className={onOpenDay ? 'cursor-pointer transition-colors hover:bg-surface-2/70' : undefined}
                    >
                      <td className="border-b border-line px-4 py-2.5 whitespace-nowrap">
                        <span className="font-medium text-ink">{formatDate(date, 'EEE, dd MMM')}</span>
                        {d.incompleteAttendance && (
                          <Badge tone="warning" className="ml-2">
                            Incomplete
                          </Badge>
                        )}
                      </td>
                      <td className="tabular border-b border-line px-4 py-2.5 font-semibold text-ink">
                        {formatHours(d.totalWorkingHours, d.totalWorkingSeconds)}
                      </td>
                      <td className="tabular border-b border-line px-4 py-2.5 text-ink-muted">
                        {formatHours(d.totalBreakHours, d.totalBreakSeconds)}
                      </td>
                      <td className="tabular border-b border-line px-4 py-2.5 text-ink-muted">{formatTime(d.firstCheckIn)}</td>
                      <td className="tabular border-b border-line px-4 py-2.5 text-ink-muted">{formatTime(d.lastCheckOut)}</td>
                      <td className="border-b border-line px-4 py-2.5 text-right">
                        {onOpenDay && <ChevronRight className="ml-auto size-4 text-ink-faint" aria-hidden="true" />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
