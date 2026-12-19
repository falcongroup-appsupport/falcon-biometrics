import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  CalendarCheck2,
  CalendarRange,
  ChevronRight,
  Coffee,
  Fingerprint,
  Hourglass,
  LogIn,
  LogOut,
  Trophy,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { StatCard } from '@/shared/ui/StatCard';
import { Badge } from '@/shared/ui/Badge';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { ChartTooltip } from '@/modules/dashboard/components/ChartTooltip';
import { formatDate, formatDuration, formatDurationShort, formatTime } from '@/shared/utils/format';

/** Short spans (e.g. a 47-second test punch) as "0m 47s" instead of "0h 00m" */
const dur = (s) => (s > 0 && s < 3600 ? formatDurationShort(s) : formatDuration(s));
import { cn } from '@/shared/utils/cn';
import { useMonthlySummary } from '../hooks/useAttendance';
import { STATUS_ORDER, buildMonth, minutesToDate, statusMeta } from '../utils/monthlySummary';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WORK = 'var(--color-emerald-600, #059669)';
const BREAK = 'var(--color-red-500, #ef4444)';

function StatusPill({ status }) {
  const meta = statusMeta(status);
  if (!meta) return <span className="text-xs text-ink-faint">Upcoming</span>;
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap', meta.pill)}>
      {meta.label}
    </span>
  );
}

/* ───────────────────────── Overview ───────────────────────── */

function AttendanceRing({ pct }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const value = pct == null ? 0 : Math.min(100, Math.max(0, pct));
  const tone = value >= 90 ? 'text-emerald-600' : value >= 60 ? 'text-amber-500' : 'text-red-500';
  return (
    <div className="relative size-32 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-surface-2" />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke="currentColor"
          className={tone}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (value / 100) * c }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="tabular font-display text-2xl font-semibold text-ink">{pct == null ? '—' : `${Math.round(pct * 10) / 10}%`}</p>
          <p className="text-[11px] text-ink-faint">attendance</p>
        </div>
      </div>
    </div>
  );
}

function Overview({ month, totals, counts }) {
  const segments = STATUS_ORDER.filter((s) => counts[s]).concat(Object.keys(counts).filter((s) => !STATUS_ORDER.includes(s)));
  const totalDays = segments.reduce((s, k) => s + counts[k], 0);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <AttendanceRing pct={totals.attendancePercentage} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-ink-faint uppercase">{formatDate(`${month}-01`, 'MMMM yyyy')}</p>
          <p className="mt-1 font-display text-xl font-semibold text-ink">
            Present {totals.presentDays}
            {totals.workingDays != null && <span className="text-ink-faint"> of {totals.workingDays} working days</span>}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {formatDuration(totals.workingSeconds)} worked
            {totals.incompleteDays > 0 && (
              <>
                {' · '}
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {totals.incompleteDays} incomplete {totals.incompleteDays === 1 ? 'day' : 'days'}
                </span>
              </>
            )}
          </p>

          {totalDays > 0 && (
            <>
              <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Day status breakdown">
                {segments.map((s) => (
                  <motion.span
                    key={s}
                    className={cn('h-full first:rounded-l-full last:rounded-r-full', statusMeta(s).bar)}
                    initial={{ width: 0 }}
                    animate={{ width: `${(counts[s] / totalDays) * 100}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                    title={`${statusMeta(s).label}: ${counts[s]}`}
                  />
                ))}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {segments.map((s) => (
                  <li key={s} className="flex items-center gap-1.5 text-ink-muted">
                    <span className={cn('size-2.5 rounded-sm', statusMeta(s).bar)} aria-hidden="true" />
                    {statusMeta(s).label}
                    <span className="tabular font-semibold text-ink">{counts[s]}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-center sm:grid-cols-4">
        {[
          ['Days with punches', totals.daysWithPunches],
          ['Absent', totals.absentDays],
          ['Week off', totals.weekOffDays],
          ['Sundays worked', totals.sundayDays != null ? `${totals.sundayWorkedDays ?? 0} / ${totals.sundayDays}` : totals.sundayWorkedDays],
        ].map(([label, value]) => (
          <div key={label} className="bg-surface px-3 py-2.5">
            <dt className="text-[11px] text-ink-faint">{label}</dt>
            <dd className="tabular mt-0.5 text-sm font-semibold text-ink">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function KpiGrid({ totals, insights }) {
  const tiles = [
    { label: 'Total worked', value: formatDuration(totals.workingSeconds), hint: `Avg ${formatDuration(totals.avgWorkingPerDay)} per day worked`, icon: Hourglass, accent: true },
    { label: 'Total break', value: formatDuration(totals.breakSeconds), hint: `Avg ${formatDuration(totals.avgBreakPerDay)} per day worked`, icon: Coffee },
    { label: 'Avg first check-in', value: formatTime(minutesToDate(insights.avgStart)), hint: insights.earliestStart != null ? `Earliest ${formatTime(minutesToDate(insights.earliestStart))}` : null, icon: LogIn },
    { label: 'Avg last check-out', value: formatTime(minutesToDate(insights.avgFinish)), hint: insights.latestFinish != null ? `Latest ${formatTime(minutesToDate(insights.latestFinish))}` : null, icon: LogOut },
    { label: 'Longest day', value: insights.longest ? formatDuration(insights.longest.working) : '—', hint: insights.longest ? formatDate(insights.longest.date, 'EEE, dd MMM') : null, icon: Trophy },
    { label: 'Punches', value: `${totals.checkIns} in · ${totals.checkOuts} out`, hint: totals.checkIns !== totals.checkOuts ? 'Unmatched punches on incomplete days' : 'All punches matched', icon: Fingerprint },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-3">
      {tiles.map((t) => (
        <StatCard key={t.label} {...t} />
      ))}
    </div>
  );
}

/* ───────────────────────── Calendar ───────────────────────── */

function MonthCalendar({ calendar, onOpenDay }) {
  const lead = (calendar[0].weekday + 6) % 7; // Monday-first grid
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Calendar</p>
        <p className="flex items-center gap-1.5 text-xs text-ink-faint">
          <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" /> Incomplete
        </p>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((d) => (
          <p key={d} className="pb-1 text-[11px] font-medium text-ink-faint">
            {d}
          </p>
        ))}
        {Array.from({ length: lead }).map((_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {calendar.map((d) => {
          const meta = statusMeta(d.status);
          const clickable = onOpenDay && !d.future;
          const label = `${formatDate(d.date, 'EEE, dd MMM')}: ${meta?.label ?? 'Upcoming'}${d.working ? `, ${formatDuration(d.working)} worked` : ''}${d.incomplete ? ', incomplete' : ''}`;
          return (
            <button
              key={d.date}
              type="button"
              disabled={!clickable}
              onClick={clickable ? () => onOpenDay(d.date) : undefined}
              title={label}
              aria-label={label}
              className={cn(
                'relative flex h-14 flex-col items-start justify-between rounded-lg p-1.5 text-left ring-1 ring-inset transition-colors sm:h-16',
                meta ? meta.cell : 'border border-dashed border-line text-ink-faint ring-transparent',
                d.today && 'outline-2 outline-offset-1 outline-brand-600',
                clickable ? 'cursor-pointer' : 'cursor-default',
              )}
            >
              <span className="tabular text-xs font-semibold">{Number(d.date.slice(8))}</span>
              {d.working > 0 && <span className="tabular w-full truncate text-[10px] font-medium opacity-80 sm:text-[11px]">{dur(d.working)}</span>}
              {d.incomplete && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500 ring-2 ring-surface" aria-hidden="true" />}
              {d.open && <span className="absolute top-1.5 right-1.5 size-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── Chart ───────────────────────── */

function DailyHoursChart({ calendar }) {
  const data = useMemo(
    () =>
      calendar.map((d) => ({
        day: d.date.slice(8),
        label: `${formatDate(d.date, 'EEE, dd MMM')}${d.status ? ` · ${statusMeta(d.status).label}` : ''}`,
        worked: Math.round((d.working / 3600) * 100) / 100,
        break: Math.round((d.break / 3600) * 100) / 100,
      })),
    [calendar],
  );

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Hours per day</p>
        <ul className="flex gap-4 text-xs text-ink-muted">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-600" aria-hidden="true" /> Working
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-red-500" aria-hidden="true" /> Break
          </li>
        </ul>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={6} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fill: 'var(--ink-faint)', fontSize: 11 }} unit="h" />
            <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<ChartTooltip labelKey="label" format={(v) => formatDuration(Number(v) * 3600)} />} />
            <Bar dataKey="worked" name="Working" stackId="h" fill={WORK} stroke="var(--surface)" strokeWidth={1} maxBarSize={18} />
            <Bar dataKey="break" name="Break" stackId="h" fill={BREAK} stroke="var(--surface)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ───────────────────────── Day table ───────────────────────── */

const minutesOf = (iso) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

/** 24-hour strip of the day: working green, break red, local time */
function MiniTimeline({ day }) {
  if (!day.timeline.length) return <div className="h-2 w-full rounded-full bg-surface-2" aria-hidden="true" />;
  return (
    <div className="relative h-2 w-full rounded-full bg-surface-2" aria-hidden="true">
      {[6, 12, 18].map((h) => (
        <span key={h} className="absolute inset-y-0 w-px bg-line" style={{ left: `${(h / 24) * 100}%` }} />
      ))}
      {day.timeline.map((s, i) => {
        const start = minutesOf(s.startTime);
        const endRaw = s.endTime ? minutesOf(s.endTime) : start;
        const end = endRaw < start ? 1440 : endRaw; // crosses midnight
        return (
          <span
            key={i}
            className={cn('absolute inset-y-0 rounded-[2px]', s.type === 'BREAK' ? 'bg-red-500' : 'bg-emerald-600')}
            style={{ left: `${(start / 1440) * 100}%`, width: `max(2px, ${((end - start) / 1440) * 100}%)` }}
          />
        );
      })}
    </div>
  );
}

const FILTERS = [
  { value: 'all', label: 'All days', test: (d) => !d.future },
  { value: 'present', label: 'Worked', test: (d) => d.working > 0 || !!d.firstIn },
  { value: 'incomplete', label: 'Incomplete', test: (d) => d.incomplete },
  { value: 'absent', label: 'Absent', test: (d) => d.status === 'ABSENT' },
  { value: 'off', label: 'Days off', test: (d) => d.status === 'WEEK_OFF' },
];

function DayTable({ calendar, onOpenDay }) {
  const [filter, setFilter] = useState('all');
  const rows = calendar.filter(FILTERS.find((f) => f.value === filter).test);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <p className="text-sm font-semibold text-ink">Day by day</p>
        <div role="radiogroup" aria-label="Filter days" className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1">
          {FILTERS.map((f) => {
            const count = calendar.filter(f.test).length;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
                  filter === f.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
                )}
              >
                {f.label}
                <span className="tabular text-ink-faint">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-ink-muted">No days match this filter.</p>
      ) : (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="text-xs text-ink-muted">
                {['Day', 'Status', 'Timeline (00–24h)', 'First in', 'Last out', 'Worked', 'Break', 'Punches', ''].map((h, i) => (
                  <th key={h || i} className={cn('border-b border-line bg-surface-2/60 px-4 py-2.5 font-medium whitespace-nowrap', h.startsWith('Timeline') && 'w-[26%]')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr
                  key={d.date}
                  onClick={onOpenDay ? () => onOpenDay(d.date) : undefined}
                  className={cn(onOpenDay && 'cursor-pointer transition-colors hover:bg-surface-2/70', d.today && 'bg-brand-500/4')}
                >
                  <td className="border-b border-line px-4 py-2.5 whitespace-nowrap">
                    <p className="font-medium text-ink">{formatDate(d.date, 'dd MMM')}</p>
                    <p className="text-xs text-ink-faint">{formatDate(d.date, 'EEEE')}{d.today ? ' · Today' : ''}</p>
                  </td>
                  <td className="border-b border-line px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={d.status} />
                      {d.incomplete && <Badge tone="warning">Incomplete</Badge>}
                      {d.open && (
                        <Badge tone="success" dot>
                          Checked in
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="border-b border-line px-4 py-2.5">
                    <MiniTimeline day={d} />
                  </td>
                  <td className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink-muted">{d.firstIn ? formatTime(d.firstIn) : '—'}</td>
                  <td className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink-muted">
                    {d.open ? <span className="text-emerald-700 dark:text-emerald-400">Still in</span> : d.lastOut ? formatTime(d.lastOut) : '—'}
                  </td>
                  <td className="tabular border-b border-line px-4 py-2.5 font-semibold whitespace-nowrap text-ink">{d.working ? dur(d.working) : '—'}</td>
                  <td className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink-muted">{d.break ? dur(d.break) : '—'}</td>
                  <td className="tabular border-b border-line px-4 py-2.5 whitespace-nowrap text-ink-muted">
                    {d.checkIns || d.checkOuts ? (
                      <span className={cn(d.checkIns !== d.checkOuts && 'text-amber-700 dark:text-amber-400')}>
                        {d.checkIns} in · {d.checkOuts} out
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="border-b border-line px-4 py-2.5 text-right">
                    {onOpenDay && <ChevronRight className="ml-auto size-4 text-ink-faint" aria-hidden="true" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Panel ───────────────────────── */

/**
 * GET /attendance/employees/{id}/monthly-summary?month=yyyy-MM (11.3).
 * Uses totals (workingSeconds, presentDays, workingDays, attendancePercentage, …), days[] (daily summaries)
 * and dayStatuses[] (PRESENT / ABSENT / WEEK_OFF / …). onOpenDay(date) opens that day's daily summary.
 */
export function MonthlySummaryPanel({ employeeId, month, onOpenDay }) {
  const { data, isLoading, error, refetch } = useMonthlySummary(employeeId, month);
  const model = useMemo(() => (data ? buildMonth(data, month) : null), [data, month]);

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load monthly summary" />;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-48 animate-pulse rounded-2xl bg-surface-2" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <StatCard key={i} label="Loading" loading />
          ))}
        </div>
      </div>
    );
  }

  if (!model?.hasData) {
    return (
      <EmptyState
        icon={CalendarRange}
        title="No attendance this month"
        description={`Nothing was recorded in ${formatDate(`${month}-01`, 'MMMM yyyy')}.`}
      />
    );
  }

  return (
    <div className="@container space-y-4">
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Overview month={month} totals={model.totals} counts={model.counts} />
        <KpiGrid totals={model.totals} insights={model.insights} />
      </div>

      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <MonthCalendar calendar={model.calendar} onOpenDay={onOpenDay} />
        <DailyHoursChart calendar={model.calendar} />
      </div>

      <DayTable calendar={model.calendar} onOpenDay={onOpenDay} />

      <p className="flex items-center gap-1.5 text-xs text-ink-faint">
        <CalendarCheck2 className="size-3.5" aria-hidden="true" />
        Attendance % = present days ÷ working days (week offs excluded). Times are shown in your local time zone.
      </p>
    </div>
  );
}
