import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, BarChart3, History, ScanLine, Table2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { EnumBadge } from '@/shared/ui/Badge';
import { EmptyState } from '@/shared/ui/Feedback';
import { PersonCell } from '@/shared/ui/Avatar';
import { Skeleton } from '@/shared/ui/Spinner';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE } from '@/shared/utils/enums';
import { formatNumber, formatTime, minutesOfDay } from '@/shared/utils/format';
import { attendanceTimeOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { ChartTooltip } from './ChartTooltip';
import { AttendancePhoto } from '@/modules/attendance/components/AttendancePhoto';

const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

export function HourlyActivityChart({ records, loading }) {
  const [view, setView] = useState('chart');

  const data = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: hourLabel(h), checkIns: 0, checkOuts: 0 }));
    records.forEach((r) => {
      const t = attendanceTimeOf(r);
      if (!t) return;
      const h = Math.floor((minutesOfDay(t) ?? NaN) / 60);
      if (Number.isNaN(h)) return;
      if (r.attendanceType === 'CHECK_IN') buckets[h].checkIns += 1;
      else if (r.attendanceType === 'CHECK_OUT') buckets[h].checkOuts += 1;
    });
    const active = buckets.map((b, i) => (b.checkIns || b.checkOuts ? i : -1)).filter((i) => i >= 0);
    if (!active.length) return [];
    const start = Math.max(0, Math.min(active[0] - 1, 6));
    const end = Math.min(23, Math.max(active[active.length - 1] + 1, 19));
    return buckets.slice(start, end + 1);
  }, [records]);

  return (
    <Card>
      <CardHeader
        title="Check-ins & check-outs by hour"
        description="Valid records for the selected day, local time"
        icon={BarChart3}
        actions={
          <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
            {[
              ['chart', BarChart3, 'Chart view'],
              ['table', Table2, 'Table view'],
            ].map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                aria-label={label}
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={
                  view === v
                    ? 'rounded-md bg-surface-2 p-1.5 text-ink'
                    : 'rounded-md p-1.5 text-ink-faint hover:text-ink'
                }
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
        }
      />
      <CardBody>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data.length ? (
          <EmptyState title="No activity yet" description="No valid check-ins or check-outs for this day." />
        ) : view === 'table' ? (
          <div className="scrollbar-thin max-h-64 overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-muted">
                  <th className="py-1.5 font-medium">Hour</th>
                  <th className="py-1.5 text-right font-medium">Check-ins</th>
                  <th className="py-1.5 text-right font-medium">Check-outs</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {data.map((d) => (
                  <tr key={d.hour} className="border-t border-line">
                    <td className="py-1.5 font-mono text-xs">{d.hour}</td>
                    <td className="py-1.5 text-right">{d.checkIns}</td>
                    <td className="py-1.5 text-right">{d.checkOuts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="mb-3 flex gap-4 text-xs text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-series-in" aria-hidden="true" /> Check-ins
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-series-out" aria-hidden="true" /> Check-outs
              </span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="hour" tickLine={false} axisLine={false} interval="preserveStartEnd" tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
                  <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<ChartTooltip />} />
                  <Bar dataKey="checkIns" name="Check-ins" fill="var(--series-in)" radius={[4, 4, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="checkOuts" name="Check-outs" fill="var(--series-out)" radius={[4, 4, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function SourceBreakdown({ records, loading }) {
  const rows = useMemo(() => {
    const counts = Object.keys(ATTENDANCE_SOURCE).map((key) => ({
      key,
      label: ATTENDANCE_SOURCE[key].label,
      count: records.filter((r) => r.attendanceSource === key).length,
    }));
    return counts;
  }, [records]);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((s, r) => s + r.count, 0);

  return (
    <Card>
      <CardHeader icon={ScanLine} title="Attendance source" description="How the day's records were captured" />
      <CardBody className="space-y-4">
        {loading
          ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
          : rows.map((r) => (
              <div key={r.key}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="text-ink">{r.label}</span>
                  <span className="tabular text-ink-muted">
                    <span className="font-medium text-ink">{formatNumber(r.count)}</span>
                    {total > 0 && <span className="ml-1.5 text-xs">({Math.round((r.count / total) * 100)}%)</span>}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-series-in transition-[width] duration-500" style={{ width: `${(r.count / max) * 100}%` }} />
                </div>
              </div>
            ))}
      </CardBody>
    </Card>
  );
}

export function RecentActivity({ records, loading, limit = 8 }) {
  const latest = records.slice(0, limit);
  return (
    <Card className="flex flex-col">
      <CardHeader
        icon={History}
        title="Latest activity"
        description="Most recent check-ins and check-outs"
        actions={
          <Link to="/attendance" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
            View all <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        }
      />
      <ul className="flex-1 divide-y divide-line">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="px-5 py-3">
              <Skeleton className="h-8 w-full" />
            </li>
          ))
        ) : latest.length ? (
          latest.map((r) => (
            <li key={r.id}>
              <Link
                to={`/attendance?record=${r.id}`}
                className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2 focus-visible:outline-none"
              >
                <div className="min-w-0 flex-1">
                  <PersonCell
                    name={employeeName(r)}
                    sub={employeeCode(r)}
                    avatar={<AttendancePhoto record={r} interactive={false} />}
                  />
                </div>
                <div className="flex flex-col items-end gap-1">
                  <EnumBadge map={ATTENDANCE_TYPE} value={r.attendanceType} />
                  <span className="tabular text-xs text-ink-faint">{formatTime(attendanceTimeOf(r))}</span>
                </div>
              </Link>
            </li>
          ))
        ) : (
          <li>
            <EmptyState title="No activity" description="Records will appear here as employees check in." />
          </li>
        )}
      </ul>
    </Card>
  );
}
