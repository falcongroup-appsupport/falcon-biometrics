import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addDays, format, startOfWeek, subWeeks } from 'date-fns';
import { fetchAllPages } from '@/shared/api/apiUtils';
import { attendanceTimeOf } from '@/shared/utils/entity';
import { dayKey, todayISO } from '@/shared/utils/format';
import { nowInTz } from '@/shared/time/timezone';
import { isCountedRecord } from '@/shared/utils/enums';
import { attendanceApi } from '../api/attendanceApi';
import { normalizeAttendance } from '../utils/normalizeAttendance';

/** Longest view is 53 weeks; shorter views slice the same data, so it's fetched once */
export const ACTIVITY_WEEKS = 53;

/** Week off — Sunday, matching the backend's monthly summary (Saturdays are working days) */
const isWeekend = (date) => date.getDay() === 0;

/**
 * Worked time per day from raw records, pairing each check-in with the next check-out
 * (same rule as the daily summary). A day still open at the end:
 *  - today → counted up to now (live)
 *  - past  → flagged incomplete (missing check-out), open time not counted
 */
function summariseDay(records, dateKey, now) {
  const sorted = records.slice().sort((a, b) => new Date(attendanceTimeOf(a)) - new Date(attendanceTimeOf(b)));
  let open = null;
  let seconds = 0;
  sorted.forEach((r) => {
    const t = new Date(attendanceTimeOf(r)).getTime();
    if (r.attendanceType === 'CHECK_IN') {
      if (open == null) open = t;
    } else if (r.attendanceType === 'CHECK_OUT' && open != null) {
      seconds += (t - open) / 1000;
      open = null;
    }
  });
  const isToday = dateKey === todayISO();
  if (open != null && isToday) seconds += (now - open) / 1000;
  return {
    seconds: Math.max(0, Math.round(seconds)),
    checkIns: sorted.filter((r) => r.attendanceType === 'CHECK_IN').length,
    incomplete: open != null && !isToday,
    live: open != null && isToday,
    first: sorted[0] ? attendanceTimeOf(sorted[0]) : null,
  };
}

/**
 * Attendance activity for one employee over the last `weeks` weeks (Mon–Sun columns, ending this week).
 * Source: GET /attendance/records?keyword={code}&fromDate&toDate (all pages); VALID + EDITED count, CANCELLED is dropped.
 */
export function useEmployeeActivity(employee, weeks) {
  const employeeId = employee?.id;
  const code = employee?.employeeCode;
  const today = nowInTz();
  const gridStart = startOfWeek(subWeeks(today, ACTIVITY_WEEKS - 1), { weekStartsOn: 1 });
  const fromDate = format(gridStart, 'yyyy-MM-dd');
  const toDate = todayISO();

  const q = useQuery({
    queryKey: ['attendance', 'activity', String(employeeId), fromDate, toDate],
    queryFn: () =>
      fetchAllPages((p) =>
        attendanceApi.records({ keyword: code, fromDate, toDate, sortBy: 'attendanceTime', sortDirection: 'ASC', ...p }),
      ),
    select: (items) =>
      items.map(normalizeAttendance).filter((r) => isCountedRecord(r) && String(r.employeeId) === String(employeeId)),
    enabled: !!employeeId && !!code,
    staleTime: 5 * 60_000,
  });

  const model = useMemo(() => {
    const now = Date.now();
    const byDate = new Map();
    (q.data ?? []).forEach((r) => {
      const key = r.attendanceDate ?? dayKey(attendanceTimeOf(r));
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key).push(r);
    });

    // Grid for the requested view: `weeks` columns ending with the current week
    const start = startOfWeek(subWeeks(nowInTz(), weeks - 1), { weekStartsOn: 1 });
    const days = [];
    for (let i = 0; i < weeks * 7; i += 1) {
      const date = addDays(start, i);
      const key = format(date, 'yyyy-MM-dd');
      const future = key > todayISO();
      const recs = byDate.get(key);
      days.push({
        key,
        date,
        future,
        weekend: isWeekend(date),
        ...(recs && !future ? summariseDay(recs, key, now) : { seconds: 0, checkIns: 0, incomplete: false, live: false, first: null }),
        present: !!recs && !future,
      });
    }

    const visible = days.filter((d) => !d.future);
    const present = visible.filter((d) => d.present);
    const totalSeconds = present.reduce((s, d) => s + d.seconds, 0);
    const best = present.reduce((b, d) => (!b || d.seconds > b.seconds ? d : b), null);

    // Longest run of present days; empty weekend days are skipped, not counted as breaks
    let streak = 0;
    let longest = 0;
    visible.forEach((d) => {
      if (d.present) {
        streak += 1;
        longest = Math.max(longest, streak);
      } else if (!d.weekend) {
        streak = 0;
      }
    });

    // Months labels: first column where a new month starts
    const months = [];
    for (let w = 0; w < weeks; w += 1) {
      const first = days[w * 7].date;
      const label = format(first, 'MMM');
      if (w === 0 || format(days[(w - 1) * 7].date, 'MMM') !== label) months.push({ col: w, label });
    }

    return {
      days,
      months,
      stats: {
        daysPresent: present.length,
        workingDays: visible.filter((d) => !d.weekend).length,
        totalSeconds,
        avgSeconds: present.length ? totalSeconds / present.length : 0,
        best,
        longest,
        incomplete: present.filter((d) => d.incomplete).length,
      },
    };
  }, [q.data, weeks]);

  return { ...model, isLoading: q.isLoading, error: q.error, refetch: q.refetch };
}
