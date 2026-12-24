import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { attendanceTimeOf, companyIdOf, companyNameOf, departmentIdOf, departmentNameOf, employeeCode, employeeIdOf, employeeName } from '@/shared/utils/entity';
import { dayKey, todayISO } from '@/shared/utils/format';
import { nowInTz } from '@/shared/time/timezone';

/** A day with more than this many hours worked counts as overtime (same rule as the activity heatmap) */
export const OVERTIME_AFTER_SECONDS = 10 * 3600;
/** Longest custom range a report can cover */
export const MAX_RANGE_DAYS = 366;

/** Sunday is the week off (Saturdays are working days) — matches the backend's monthly summary */
const isWeekOffKey = (key) => parseISO(key).getDay() === 0;

export const DAY_STATUS = {
  PRESENT: { label: 'Present', tone: 'success' },
  LIVE: { label: 'Still in', tone: 'info' },
  ABSENT: { label: 'Absent', tone: 'danger' },
  WEEK_OFF: { label: 'Week off', tone: 'muted' },
  LEAVE: { label: 'On vacation', tone: 'warning' },
};

/** Every yyyy-MM-dd from `from` to `to` (inclusive) */
export function daysBetween(from, to) {
  const start = parseISO(from);
  const n = differenceInCalendarDays(parseISO(to), start);
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
}

/**
 * One employee's punches on one day → worked time. Each check-in pairs with the next check-out
 * (same rule as the daily summary). Still open at the end: today → counted up to now; earlier → missing check-out.
 */
function summariseDay(punches, isToday, nowMs) {
  const sorted = punches.slice().sort((a, b) => new Date(attendanceTimeOf(a)) - new Date(attendanceTimeOf(b)));
  let open = null;
  let seconds = 0;
  let checkIns = 0;
  let checkOuts = 0;
  let firstIn = null;
  let lastOut = null;
  for (const r of sorted) {
    const at = attendanceTimeOf(r);
    const t = new Date(at).getTime();
    if (r.attendanceType === 'CHECK_IN') {
      checkIns += 1;
      firstIn ??= at;
      if (open == null) open = t;
    } else if (r.attendanceType === 'CHECK_OUT') {
      checkOuts += 1;
      lastOut = at;
      if (open != null) {
        seconds += (t - open) / 1000;
        open = null;
      }
    }
  }
  const live = open != null && isToday;
  if (live) seconds += (nowMs - open) / 1000;
  seconds = Math.max(0, Math.round(seconds));
  return {
    seconds,
    checkIns,
    checkOuts,
    firstIn,
    lastOut,
    live,
    incomplete: open != null && !isToday,
    overtime: Math.max(0, seconds - OVERTIME_AFTER_SECONDS),
  };
}

/** The employee fields every report row carries */
const employeeInfo = (e) => ({
  employeeId: e.id,
  employee: employeeName(e),
  code: employeeCode(e),
  companyId: companyIdOf(e),
  company: companyNameOf(e),
  departmentId: departmentIdOf(e),
  department: departmentNameOf(e),
  designation: e.designation ?? '',
});

/**
 * Raw API data → one entry per employee with a day-by-day breakdown.
 * - Anyone with punches in the period is always included — even if they're missing from the
 *   approved-employees list (their details then come from the records themselves).
 * - Employees with attendance switched off and no punches are left out (they can't be absent).
 * - Days before an employee registered don't count as absent (punches on those days still count).
 * - Future days are never counted.
 * Returns { employeeDays, info } — info explains what was loaded, for the on-screen note.
 */
export function buildEmployeeDays({ employees, records, from, to, companyId, departmentId, suspensions = [] }) {
  // Vacations / suspensions by employee — those days are "On vacation", not absent
  const leave = new Map();
  for (const sp of suspensions) {
    if (sp.status === 'CANCELLED' || sp.employeeId == null || !sp.startDate || !sp.lastDay) continue;
    const k = String(sp.employeeId);
    if (!leave.has(k)) leave.set(k, []);
    leave.get(k).push(sp);
  }
  const onLeave = (id, day) => (leave.get(String(id)) ?? []).find((sp) => sp.startDate <= day && day <= sp.lastDay) ?? null;

  const today = todayISO();
  const nowMs = nowInTz().getTime();
  const days = daysBetween(from, to < today ? to : today);
  const inScope = (x) =>
    (!companyId || String(companyIdOf(x)) === String(companyId)) && (!departmentId || String(departmentIdOf(x)) === String(departmentId));

  const punches = new Map(); // `${employeeId}|${day}` → records
  const punched = new Map(); // employeeId → a record (for name, code, company)
  for (const r of records) {
    const id = employeeIdOf(r) ?? r.employeeId;
    const day = dayKey(attendanceTimeOf(r));
    if (id == null || !day || !inScope(r)) continue;
    const key = `${id}|${day}`;
    if (!punches.has(key)) punches.set(key, []);
    punches.get(key).push(r);
    if (!punched.has(String(id))) punched.set(String(id), r);
  }

  const people = new Map();
  let attendanceOff = 0;
  for (const e of employees) {
    const id = String(e.id ?? e.employeeId);
    if (!inScope(e)) continue;
    if (e.attendanceEnabled === false && !punched.has(id)) {
      attendanceOff += 1;
      continue;
    }
    people.set(id, { ...e, id });
  }
  let fromRecords = 0;
  for (const [id, r] of punched) {
    if (people.has(id)) continue;
    fromRecords += 1;
    people.set(id, {
      id,
      fullName: employeeName(r),
      employeeCode: employeeCode(r),
      companyId: companyIdOf(r),
      companyName: companyNameOf(r),
      departmentId: departmentIdOf(r),
      departmentName: departmentNameOf(r),
      designation: r.designation,
    });
  }

  const employeeDays = [...people.values()].map((e) => {
    const joined = dayKey(e.createdAt ?? e.registeredAt);
    const rows = [];
    for (const day of days) {
      const list = punches.get(`${e.id}|${day}`);
      const weekOff = isWeekOffKey(day);
      if (list?.some((r) => r.attendanceType === 'CHECK_IN')) {
        const s = summariseDay(list, day === today, nowMs);
        rows.push({ date: day, weekOff, status: s.live ? 'LIVE' : 'PRESENT', present: true, ...s });
      } else if (joined && day < joined) {
        continue; // not registered yet — can't be absent
      } else if (!weekOff && onLeave(e.id, day)) {
        rows.push({ date: day, weekOff, status: 'LEAVE', present: false, leave: true, leaveReason: onLeave(e.id, day).reason, seconds: 0, overtime: 0, checkIns: 0 });
      } else {
        rows.push({ date: day, weekOff, status: weekOff ? 'WEEK_OFF' : 'ABSENT', present: false, seconds: 0, overtime: 0, checkIns: 0 });
      }
    }
    return { info: employeeInfo(e), days: rows };
  });

  return {
    employeeDays,
    info: { records: records.length, employees: employees.length, people: people.size, fromRecords, attendanceOff, days: days.length },
  };
}

const note = (d) => [d.incomplete && 'Missing check-out', d.live && 'Still checked in', d.weekOff && d.present && 'Worked on week off', d.leave && d.leaveReason].filter(Boolean).join(' · ');

/** One row per employee per day */
export function dayRows(employeeDays) {
  return employeeDays.flatMap(({ info, days }) =>
    days.map((d) => ({
      ...info,
      key: `${info.employeeId}|${d.date}`,
      date: d.date,
      weekday: format(parseISO(d.date), 'EEE'),
      status: d.status,
      statusLabel: DAY_STATUS[d.status].label,
      present: d.present,
      absent: d.status === 'ABSENT',
      leave: d.status === 'LEAVE',
      firstIn: d.firstIn ?? null,
      lastOut: d.lastOut ?? null,
      // Blank (not 0h 00m) when they didn't come in
      worked: d.present ? d.seconds : null,
      checkIns: d.present ? d.checkIns : null,
      overtime: d.overtime > 0 ? d.overtime : null,
      incomplete: !!d.incomplete,
      note: note(d),
    })),
  );
}

/** One row per employee — totals over the period */
export function summaryRows(employeeDays) {
  return employeeDays.map(({ info, days }) => {
    // Working days exclude Sundays and vacation days
    const working = days.filter((d) => !d.weekOff && !d.leave);
    const presentDays = days.filter((d) => d.present);
    const presentWorking = working.filter((d) => d.present).length;
    const worked = presentDays.reduce((s, d) => s + d.seconds, 0);
    const overtimeDays = days.filter((d) => d.overtime > 0);
    return {
      ...info,
      key: String(info.employeeId),
      workingDays: working.length,
      presentDays: presentDays.length,
      absentDays: working.length - presentWorking,
      weekOffWorked: days.filter((d) => d.weekOff && d.present).length,
      leaveDays: days.filter((d) => d.leave).length,
      attendancePct: working.length ? (presentWorking / working.length) * 100 : null,
      worked,
      avgPerDay: presentDays.length ? Math.round(worked / presentDays.length) : 0,
      overtimeDays: overtimeDays.length,
      overtime: overtimeDays.reduce((s, d) => s + d.overtime, 0),
      missedCheckouts: days.filter((d) => d.incomplete).length,
      firstPresent: presentDays[0]?.date ?? null,
      lastPresent: presentDays.at(-1)?.date ?? null,
      present: presentDays.length > 0,
      absent: working.length - presentWorking > 0,
      status: presentDays.length === 0 ? (working.length === 0 && days.some((d) => d.leave) ? 'LEAVE' : 'ABSENT') : 'PRESENT',
      leave: days.some((d) => d.leave),
    };
  });
}

/**
 * Status filter: all | present | absent.
 * Day rows: present = came in that day, absent = missed a working day (week-off rows only show under "all").
 * Summary rows: present = came in at least once, absent = missed at least one working day.
 */
export function filterByStatus(rows, status) {
  if (status === 'present') return rows.filter((r) => r.present);
  if (status === 'absent') return rows.filter((r) => r.absent);
  if (status === 'leave') return rows.filter((r) => r.leave);
  return rows;
}

/** Search by name, code, company or department */
export function filterByKeyword(rows, keyword) {
  const q = keyword.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => [r.employee, r.code, r.company, r.department, r.designation].some((v) => String(v ?? '').toLowerCase().includes(q)));
}

export const GROUP_BY = {
  none: { label: 'No grouping' },
  company: { label: 'Company', keyOf: (r) => String(r.companyId ?? r.company ?? '—'), labelOf: (r) => r.company || 'No company' },
  department: {
    label: 'Department',
    keyOf: (r) => `${r.companyId ?? ''}|${r.departmentId ?? r.department ?? '—'}`,
    labelOf: (r) => r.department || 'No department',
    subOf: (r) => r.company,
  },
};

/** Rows → [{ key, label, sub, rows }] sorted by label; one group with everything when groupBy is "none" */
export function groupRows(rows, groupBy) {
  const g = GROUP_BY[groupBy];
  if (!g?.keyOf) return [{ key: 'all', label: null, rows }];
  const map = new Map();
  for (const r of rows) {
    const key = g.keyOf(r);
    if (!map.has(key)) map.set(key, { key, label: g.labelOf(r), sub: g.subOf?.(r) ?? null, rows: [] });
    map.get(key).rows.push(r);
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label) || String(a.sub ?? '').localeCompare(String(b.sub ?? '')));
}

/** Sort rows by employee name, then date */
export const sortRows = (rows) =>
  rows.slice().sort((a, b) => a.employee.localeCompare(b.employee) || String(a.date ?? '').localeCompare(String(b.date ?? '')));

/**
 * Headline numbers for a set of rows.
 * Day rows (daily report / day by day): counts are days. Summary rows: counts are summed days.
 */
export function totalsOf(rows, layout) {
  if (layout === 'summary') {
    const working = rows.reduce((s, r) => s + r.workingDays, 0);
    const absent = rows.reduce((s, r) => s + r.absentDays, 0);
    const presentDays = rows.reduce((s, r) => s + r.presentDays, 0);
    const worked = rows.reduce((s, r) => s + r.worked, 0);
    return {
      employees: rows.length,
      workingDays: working,
      presentDays,
      absentDays: absent,
      weekOffWorked: rows.reduce((s, r) => s + r.weekOffWorked, 0),
      leaveDays: rows.reduce((s, r) => s + (r.leaveDays ?? 0), 0),
      attendancePct: working ? ((working - absent) / working) * 100 : null,
      worked,
      avgPerDay: presentDays ? Math.round(worked / presentDays) : 0,
      overtimeDays: rows.reduce((s, r) => s + r.overtimeDays, 0),
      overtime: rows.reduce((s, r) => s + r.overtime, 0),
      missedCheckouts: rows.reduce((s, r) => s + r.missedCheckouts, 0),
    };
  }
  const working = rows.filter((r) => r.status !== 'WEEK_OFF' && r.status !== 'LEAVE' && !(r.present && isWeekOffKey(r.date)));
  const presentWorking = working.filter((r) => r.present).length;
  const worked = rows.reduce((s, r) => s + (r.worked ?? 0), 0);
  const present = rows.filter((r) => r.present).length;
  return {
    employees: new Set(rows.map((r) => r.employeeId)).size,
    present,
    absent: rows.filter((r) => r.absent).length,
    weekOff: rows.filter((r) => r.status === 'WEEK_OFF').length,
    leave: rows.filter((r) => r.status === 'LEAVE').length,
    leaveDays: rows.filter((r) => r.status === 'LEAVE').length,
    stillIn: rows.filter((r) => r.status === 'LIVE').length,
    attendancePct: working.length ? (presentWorking / working.length) * 100 : null,
    worked,
    avgPerDay: present ? Math.round(worked / present) : 0,
    checkIns: rows.reduce((s, r) => s + (r.checkIns ?? 0), 0),
    overtimeDays: rows.filter((r) => r.overtime > 0).length,
    overtime: rows.reduce((s, r) => s + (r.overtime ?? 0), 0),
    missedCheckouts: rows.filter((r) => r.incomplete).length,
  };
}
