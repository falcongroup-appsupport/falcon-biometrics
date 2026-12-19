import { addDays, format } from 'date-fns';
import { dayKey } from '@/shared/utils/format';
import { tzDate } from '@/shared/time/timezone';
import { attendanceTimeOf, employeeIdOf, employeeName } from '@/shared/utils/entity';

export const DEFAULT_CUTOFF = '23:00';
const CUTOFF_KEY = 'fb-missed-checkout-cutoff';

export const readCutoff = () => {
  try {
    const v = localStorage.getItem(CUTOFF_KEY);
    return /^\d{2}:\d{2}$/.test(v ?? '') ? v : DEFAULT_CUTOFF;
  } catch {
    return DEFAULT_CUTOFF;
  }
};

export const saveCutoff = (value) => {
  try {
    localStorage.setItem(CUTOFF_KEY, value);
  } catch {
    /* storage unavailable */
  }
};

/** Local calendar day of a record (backend attendanceDate first) */
export const recordDay = (r) => {
  if (r.attendanceDate) return r.attendanceDate;
  const t = attendanceTimeOf(r);
  return t ? dayKey(t) : null;
};

/** "yyyy-MM-dd" + "HH:mm" → that wall-clock moment in the display time zone */
export const atTime = (day, hhmm) => {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return tzDate(y, mo - 1, d, h, mi, 0);
};

/** "yyyy-MM-dd" + n days */
export const shiftDay = (day, n) => format(addDays(atTime(day, '12:00'), n), 'yyyy-MM-dd');

/**
 * Days where an employee's last counted punch (VALID or EDITED) is a check-in (no check-out after it).
 * A day is only flagged once its cutoff time has passed — past days always,
 * today only after `cutoff` (default 11:00 PM). Future days are ignored.
 *
 * Returns one row per employee-day, shaped like an attendance record (the last check-in)
 * so the normal table columns and detail drawer work on it, plus:
 *   day, firstIn, lastIn, checkIns, punches, openSeconds,
 *   nextDayCheckout — the next day's first punch when it's a CHECK_OUT (employee punched out the
 *   next morning); editing its time back to `day` closes the day. Load the range one day past
 *   `toDate` so this can be found; days after `toDate` are not listed.
 */
export function findMissedCheckouts(records, { cutoff = DEFAULT_CUTOFF, now = new Date(), toDate } = {}) {
  const groups = new Map();
  for (const r of records) {
    if (r.recordStatus === 'CANCELLED') continue;
    const employeeId = employeeIdOf(r);
    const day = recordDay(r);
    if (employeeId == null || !day || !attendanceTimeOf(r)) continue;
    const key = `${employeeId}|${day}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }

  const byTime = (a, b) => new Date(attendanceTimeOf(a)) - new Date(attendanceTimeOf(b));
  groups.forEach((list) => list.sort(byTime));

  const rows = [];
  for (const [key, list] of groups) {
    const [employeeId, day] = key.split('|');
    if (toDate && day > toDate) continue; // loaded only to look for next-morning check-outs
    if (now < atTime(day, cutoff)) continue; // day not over yet

    const last = list.at(-1);
    if (last.attendanceType !== 'CHECK_IN') continue;

    const checkIns = list.filter((r) => r.attendanceType === 'CHECK_IN');
    const lastIn = new Date(attendanceTimeOf(last));
    const endOfDay = atTime(day, '23:59');
    const until = now < endOfDay ? now : endOfDay;
    const nextDayFirst = groups.get(`${employeeId}|${shiftDay(day, 1)}`)?.[0];

    rows.push({
      ...last,
      day,
      firstIn: attendanceTimeOf(checkIns[0]),
      lastIn: attendanceTimeOf(last),
      checkIns: checkIns.length,
      punches: list.length,
      openSeconds: Math.max(0, (until - lastIn) / 1000),
      nextDayCheckout: nextDayFirst?.attendanceType === 'CHECK_OUT' ? nextDayFirst : null,
    });
  }

  return rows.sort((a, b) => b.day.localeCompare(a.day) || employeeName(a).localeCompare(employeeName(b)));
}

/** Suggested check-out for the manual entry: 6:00 PM that day, or 1 min after the last check-in if later; never in the future */
export const suggestedCheckout = (row, now = new Date()) => {
  const sixPm = atTime(row.day, '18:00');
  const afterLast = new Date(new Date(row.lastIn).getTime() + 60_000);
  const pick = afterLast > sixPm ? afterLast : sixPm;
  return pick > now ? now : pick;
};

