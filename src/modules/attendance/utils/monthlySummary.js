import { eachDayOfInterval, endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { extractTables } from '@/shared/utils/metrics';
import { humanize } from '@/shared/utils/format';

/**
 * Day statuses from GET /attendance/employees/{id}/monthly-summary (dayStatuses[].status).
 * `cell` colours the calendar, `bar` the breakdown strip, `pill` the table badge.
 * Unknown statuses still render (humanized, neutral).
 */
export const DAY_STATUS = {
  PRESENT: {
    label: 'Present',
    cell: 'bg-emerald-500/12 text-emerald-900 ring-emerald-500/30 hover:bg-emerald-500/20 dark:text-emerald-200',
    bar: 'bg-emerald-500',
    pill: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-400',
  },
  ABSENT: {
    label: 'Absent',
    cell: 'bg-red-500/8 text-red-900 ring-red-500/25 hover:bg-red-500/15 dark:text-red-200',
    bar: 'bg-red-400',
    pill: 'bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-400',
  },
  WEEK_OFF: {
    label: 'Week off',
    cell: 'bg-zinc-500/8 text-ink-muted ring-line hover:bg-zinc-500/12',
    bar: 'bg-zinc-300 dark:bg-zinc-600',
    pill: 'bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-300',
  },
  SUNDAY_WORKED: {
    label: 'Worked on Sunday',
    cell: 'bg-violet-500/12 text-violet-900 ring-violet-500/30 hover:bg-violet-500/20 dark:text-violet-200',
    bar: 'bg-violet-500',
    pill: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-400',
  },
  PENDING: {
    label: 'Pending',
    cell: 'bg-sky-500/10 text-sky-900 ring-sky-500/30 hover:bg-sky-500/15 dark:text-sky-200',
    bar: 'bg-sky-400',
    pill: 'bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-400',
  },
};
DAY_STATUS.WEEK_OFF_WORKED = { ...DAY_STATUS.SUNDAY_WORKED, label: 'Worked on week off' };

const FALLBACK = {
  cell: 'bg-surface-2 text-ink-muted ring-line hover:bg-surface-2/70',
  bar: 'bg-zinc-400',
  pill: 'bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-300',
};
export const statusMeta = (status) => (status ? DAY_STATUS[status] ?? { ...FALLBACK, label: humanize(status) } : null);

/** Order of the breakdown strip / legend */
export const STATUS_ORDER = ['PRESENT', 'SUNDAY_WORKED', 'WEEK_OFF_WORKED', 'PENDING', 'ABSENT', 'WEEK_OFF'];

const dayDate = (d) => String(d.attendanceDate ?? d.date ?? '').slice(0, 10) || null;
const num = (v) => (typeof v === 'number' && !Number.isNaN(v) ? v : null);
/** Minutes since local midnight */
const localMinutes = (iso) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** Minutes since midnight → Date today (for formatTime) */
export const minutesToDate = (m) => (m == null ? null : new Date(2000, 0, 1, Math.floor(m / 60), Math.round(m % 60)));

/**
 * Normalizes the monthly summary into everything the panel renders:
 * one entry per calendar day of the month (with its status and day summary), totals and insights.
 */
export function buildMonth(data, month, today = format(new Date(), 'yyyy-MM-dd')) {
  const days = (Array.isArray(data?.days) ? data.days : extractTables(data).find(({ rows }) => rows.some(dayDate))?.rows ?? [])
    .filter(dayDate);
  const byDate = new Map(days.map((d) => [dayDate(d), d]));
  const statusByDate = new Map((data?.dayStatuses ?? []).map((s) => [String(s.date).slice(0, 10), s.status]));

  const first = startOfMonth(parseISO(`${month}-01`));
  const calendar = eachDayOfInterval({ start: first, end: endOfMonth(first) }).map((d) => {
    const date = format(d, 'yyyy-MM-dd');
    const summary = byDate.get(date) ?? null;
    const punches = (summary?.totalCheckIns ?? 0) + (summary?.totalCheckOuts ?? 0);
    const status = statusByDate.get(date) ?? (punches > 0 ? 'PRESENT' : null);
    return {
      date,
      weekday: d.getDay(), // 0 = Sunday
      future: date > today,
      today: date === today,
      status,
      summary,
      working: summary?.totalWorkingSeconds ?? 0,
      break: summary?.totalBreakSeconds ?? 0,
      elapsed: summary?.totalElapsedSeconds ?? 0,
      checkIns: summary?.totalCheckIns ?? 0,
      checkOuts: summary?.totalCheckOuts ?? 0,
      incomplete: !!summary?.incompleteAttendance,
      open: !!summary?.currentlyCheckedIn,
      firstIn: summary?.firstCheckIn ?? null,
      lastOut: summary?.lastCheckOut ?? null,
      timeline: summary?.timeline ?? [],
    };
  });

  const worked = calendar.filter((d) => d.working > 0 || d.firstIn);
  const counts = {};
  calendar.forEach((d) => {
    if (d.status) counts[d.status] = (counts[d.status] ?? 0) + 1;
  });

  const workingSeconds = num(data?.workingSeconds) ?? calendar.reduce((s, d) => s + d.working, 0);
  const breakSeconds = num(data?.breakSeconds) ?? calendar.reduce((s, d) => s + d.break, 0);
  const presentDays = num(data?.presentDays) ?? counts.PRESENT ?? worked.length;
  const workingDays = num(data?.workingDays);
  const pct =
    num(data?.attendancePercentage) ?? (workingDays ? Math.round((presentDays / workingDays) * 10000) / 100 : null);

  const starts = worked.filter((d) => d.firstIn).map((d) => localMinutes(d.firstIn));
  const ends = worked.filter((d) => d.lastOut && !d.open).map((d) => localMinutes(d.lastOut));
  const longest = worked.reduce((best, d) => (!best || d.working > best.working ? d : best), null);

  return {
    calendar,
    counts,
    totals: {
      workingSeconds,
      breakSeconds,
      presentDays,
      workingDays,
      absentDays: num(data?.absentDays) ?? counts.ABSENT ?? null,
      weekOffDays: num(data?.weekOffDays) ?? counts.WEEK_OFF ?? null,
      sundayDays: num(data?.sundayDays),
      sundayWorkedDays: num(data?.sundayWorkedDays),
      pendingDays: num(data?.pendingDays),
      incompleteDays: num(data?.incompleteDays) ?? calendar.filter((d) => d.incomplete).length,
      daysWithPunches: num(data?.daysWithPunches) ?? worked.length,
      attendancePercentage: pct,
      avgWorkingPerDay: worked.length ? workingSeconds / worked.length : null,
      avgBreakPerDay: worked.length ? breakSeconds / worked.length : null,
      checkIns: calendar.reduce((s, d) => s + d.checkIns, 0),
      checkOuts: calendar.reduce((s, d) => s + d.checkOuts, 0),
    },
    insights: {
      avgStart: avg(starts),
      earliestStart: starts.length ? Math.min(...starts) : null,
      avgFinish: avg(ends),
      latestFinish: ends.length ? Math.max(...ends) : null,
      longest: longest?.working ? longest : null,
    },
    hasData: days.length > 0 || statusByDate.size > 0,
  };
}
