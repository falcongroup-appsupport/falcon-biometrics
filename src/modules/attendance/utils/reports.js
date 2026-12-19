import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatSimilarity, formatTime, humanize } from '@/shared/utils/format';
import { attendanceTimeOf, companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { fmtDuration } from '@/shared/export/exporters';
import { buildMonth, minutesToDate, statusMeta } from './monthlySummary';
import { openSegmentIndex } from './timeline';

/**
 * Report builders for ExportButtons — each returns the report object described in
 * shared/export/exporters.js. `employee` is { name, code, company, department } (any may be empty).
 */

const enumLabel = (map, v) => (v ? map[v]?.label ?? humanize(v) : '');
const who = (employee) => [employee?.name, employee?.code].filter(Boolean).join(' · ');
const employeeMeta = (employee) =>
  [
    ['Employee', employee?.name],
    ['Code', employee?.code],
    ['Company', employee?.company],
    ['Department', employee?.department],
  ].filter(([, v]) => v);
const fileStem = (employee) => [employee?.name, employee?.code].filter(Boolean).join('_') || 'Employee';

/** Employee header info from an employee object (detail page) or a record */
export const employeeInfo = (x, fallbackName) => ({
  name: employeeName(x) || fallbackName || '',
  code: employeeCode(x),
  company: companyNameOf(x),
  department: departmentNameOf(x),
});

const DAY_TONE = { PRESENT: 'success', ABSENT: 'danger', WEEK_OFF: 'muted', SUNDAY_WORKED: 'violet', WEEK_OFF_WORKED: 'violet', PENDING: 'info' };
const TYPE_TONE = { CHECK_IN: 'success', CHECK_OUT: 'danger' };

/* ───────────────────────── Monthly ───────────────────────── */

export function monthlyReport(data, month, employee) {
  const m = buildMonth(data, month);
  if (!m.hasData) return null;
  const t = m.totals;
  const monthLabel = formatDate(`${month}-01`, 'MMMM yyyy');
  const pastDays = m.calendar.filter((d) => !d.future);

  return {
    fileName: `Monthly_attendance_${fileStem(employee)}_${month}`,
    title: 'Monthly attendance',
    subtitle: [who(employee), monthLabel].filter(Boolean).join(' · '),
    orientation: 'landscape',
    meta: [...employeeMeta(employee), ['Month', monthLabel]],
    stats: [
      ['Attendance', t.attendancePercentage != null ? `${Math.round(t.attendancePercentage * 10) / 10}%` : '—'],
      ['Present / working days', t.workingDays != null ? `${t.presentDays} / ${t.workingDays}` : t.presentDays],
      ['Absent days', t.absentDays ?? '—'],
      ['Week off', t.weekOffDays ?? '—'],
      ['Sundays worked', t.sundayDays != null ? `${t.sundayWorkedDays ?? 0} / ${t.sundayDays}` : t.sundayWorkedDays ?? '—'],
      ['Incomplete days', t.incompleteDays],
      ['Total worked', fmtDuration(t.workingSeconds)],
      ['Total break', fmtDuration(t.breakSeconds)],
      ['Avg worked / day', fmtDuration(t.avgWorkingPerDay)],
      ['Avg first check-in', m.insights.avgStart != null ? formatTime(minutesToDate(m.insights.avgStart)) : '—'],
      ['Avg last check-out', m.insights.avgFinish != null ? formatTime(minutesToDate(m.insights.avgFinish)) : '—'],
      ['Longest day', m.insights.longest ? `${fmtDuration(m.insights.longest.working)} (${formatDate(m.insights.longest.date, 'dd MMM')})` : '—'],
    ],
    tables: [
      {
        name: 'Days',
        columns: [
          { header: 'Date', key: 'date', type: 'date', width: 14 },
          { header: 'Day', key: 'weekday', width: 12 },
          { header: 'Status', key: 'status', width: 18, tone: true },
          { header: 'First in', key: 'firstIn', type: 'time', width: 12 },
          { header: 'Last out', key: 'lastOut', type: 'time', width: 12 },
          { header: 'Worked', key: 'working', type: 'duration', width: 11 },
          { header: 'Break', key: 'break', type: 'duration', width: 11 },
          { header: 'Elapsed', key: 'elapsed', type: 'duration', width: 11 },
          { header: 'Check-ins', key: 'checkIns', type: 'number', width: 11 },
          { header: 'Check-outs', key: 'checkOuts', type: 'number', width: 11 },
          { header: 'Note', key: 'note', width: 22 },
        ],
        rows: pastDays.map((d) => ({
          date: d.date,
          weekday: formatDate(d.date, 'EEEE'),
          status: statusMeta(d.status)?.label ?? '',
          rawStatus: d.status,
          firstIn: d.firstIn,
          lastOut: d.open ? null : d.lastOut,
          working: d.working || null,
          break: d.break || null,
          elapsed: d.elapsed || null,
          checkIns: d.checkIns || null,
          checkOuts: d.checkOuts || null,
          note: [d.incomplete && 'Incomplete', d.open && 'Still checked in', d.checkIns !== d.checkOuts && 'Unmatched punches'].filter(Boolean).join(', '),
        })),
        rowTone: (r) => DAY_TONE[r.rawStatus] ?? null,
        totals: {
          working: t.workingSeconds,
          break: t.breakSeconds,
          elapsed: pastDays.reduce((s, d) => s + d.elapsed, 0),
          checkIns: t.checkIns,
          checkOuts: t.checkOuts,
        },
      },
      {
        name: 'Sessions',
        columns: [
          { header: 'Date', key: 'date', type: 'date', width: 14 },
          { header: 'Type', key: 'type', width: 12, tone: true },
          { header: 'Start', key: 'start', type: 'time', width: 12 },
          { header: 'End', key: 'end', type: 'time', width: 12 },
          { header: 'Duration', key: 'duration', type: 'duration', width: 12 },
        ],
        rows: pastDays.flatMap((d) =>
          d.timeline.map((s, i) => {
            const open = i === openSegmentIndex(d.timeline, d.summary);
            return {
              date: d.date,
              type: s.type === 'BREAK' ? 'Break' : open ? 'Working (open)' : 'Working',
              rawType: s.type,
              start: s.startTime,
              end: open ? null : s.endTime,
              duration: s.durationSeconds,
            };
          }),
        ),
        rowTone: (r) => (r.rawType === 'BREAK' ? 'danger' : 'success'),
      },
    ],
  };
}

/* ───────────────────────── Daily ───────────────────────── */

export function dailyReport(summary, records, date, employee) {
  const s = summary ?? {};
  const timeline = s.timeline ?? [];
  if (!timeline.length && !records?.length && !s.totalCheckIns) return null;
  const openIdx = openSegmentIndex(timeline, s);
  const dateLabel = formatDate(date, 'EEEE, dd MMMM yyyy');
  const status = s.currentlyCheckedIn ? 'Working now' : s.incompleteAttendance ? 'Incomplete' : 'Day complete';

  return {
    fileName: `Daily_attendance_${fileStem(employee)}_${date}`,
    title: 'Daily attendance',
    subtitle: [who(employee), dateLabel].filter(Boolean).join(' · '),
    orientation: 'portrait',
    meta: [...employeeMeta(employee), ['Date', dateLabel], ['Status', status]],
    stats: [
      ['Worked', fmtDuration(s.totalWorkingSeconds)],
      ['Break', fmtDuration(s.totalBreakSeconds)],
      ['Elapsed', fmtDuration(s.totalElapsedSeconds)],
      ['First check-in', s.firstCheckIn ? formatTime(s.firstCheckIn) : '—'],
      ['Last check-out', s.currentlyCheckedIn ? 'Still in' : s.lastCheckOut ? formatTime(s.lastCheckOut) : '—'],
      ['Check-ins', s.totalCheckIns ?? 0],
      ['Check-outs', s.totalCheckOuts ?? 0],
      ['Status', status],
    ],
    tables: [
      {
        name: 'Timeline',
        columns: [
          { header: '#', key: 'n', type: 'number', width: 6 },
          { header: 'Type', key: 'type', width: 16, tone: true },
          { header: 'Start', key: 'start', type: 'time', width: 12 },
          { header: 'End', key: 'end', type: 'time', width: 12 },
          { header: 'Duration', key: 'duration', type: 'duration', width: 12 },
        ],
        rows: timeline.map((seg, i) => ({
          n: i + 1,
          type: seg.type === 'BREAK' ? 'Break' : i === openIdx ? (s.currentlyCheckedIn ? 'Working (now)' : 'Working (no check-out)') : 'Working',
          rawType: seg.type,
          start: seg.startTime,
          end: i === openIdx ? null : seg.endTime,
          duration: seg.durationSeconds,
        })),
        rowTone: (r) => (r.rawType === 'BREAK' ? 'danger' : 'success'),
        totals: { duration: s.totalElapsedSeconds },
      },
      ...(records?.length
        ? [
            {
              name: 'Punches',
              columns: [
                { header: 'Time', key: 'time', type: 'time', width: 12 },
                { header: 'Type', key: 'type', width: 12, tone: true },
                { header: 'Source', key: 'source', width: 14 },
                { header: 'Status', key: 'status', width: 11 },
                { header: 'Face match', key: 'face', width: 11, align: 'right' },
                { header: 'Location', key: 'location', width: 40, pdfMaxChars: 70 },
                { header: 'Reason', key: 'reason', width: 28, pdfMaxChars: 40 },
              ],
              rows: records.map((r) => ({
                time: attendanceTimeOf(r),
                type: enumLabel(ATTENDANCE_TYPE, r.attendanceType),
                rawType: r.attendanceType,
                source: enumLabel(ATTENDANCE_SOURCE, r.attendanceSource),
                status: enumLabel(RECORD_STATUS, r.recordStatus),
                face: r.faceSimilarity != null ? formatSimilarity(r.faceSimilarity) : '',
                location: r.reportedWorkLocation || r.locationAddress || '',
                reason: r.reason || r.cancellationReason || '',
              })),
              rowTone: (r) => TYPE_TONE[r.rawType] ?? null,
            },
          ]
        : []),
    ],
  };
}

/* ───────────────────────── Records list ───────────────────────── */

const rangeLabel = (from, to) =>
  from && to && from !== to ? `${formatDate(from)} to ${formatDate(to)}` : from || to ? formatDate(from || to) : 'All dates';

const filterMeta = (f, extra = []) =>
  [
    ['Dates', rangeLabel(f.fromDate, f.toDate)],
    ['Company', f.companyName],
    ['Department', f.departmentName],
    ['Search', f.keyword],
    ['Type', f.attendanceType && enumLabel(ATTENDANCE_TYPE, f.attendanceType)],
    ['Source', f.attendanceSource && enumLabel(ATTENDANCE_SOURCE, f.attendanceSource)],
    ...extra,
  ].filter(([, v]) => v);

const fileRange = (f) => [f.fromDate, f.toDate].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join('_to_') || 'all';

/** Attendance records page (All / Valid / Edited / Cancelled tabs) */
export function recordsReport(records, filters, statusLabel) {
  if (!records.length) return null;
  const checkIns = records.filter((r) => r.attendanceType === 'CHECK_IN').length;
  const people = new Set(records.map((r) => r.employeeId ?? employeeCode(r))).size;

  return {
    fileName: `Attendance_records_${statusLabel.replace(/\s+/g, '_')}_${fileRange(filters)}`,
    title: 'Attendance records',
    subtitle: `${statusLabel} · ${rangeLabel(filters.fromDate, filters.toDate)}`,
    orientation: 'landscape',
    meta: filterMeta(filters, [['Records', statusLabel]]),
    stats: [
      ['Records', records.length],
      ['Employees', people],
      ['Check-ins', checkIns],
      ['Check-outs', records.length - checkIns],
      ['Manual entries', records.filter((r) => r.attendanceSource === 'HR_MANUAL').length],
      ['Edited / cancelled', `${records.filter((r) => r.recordStatus === 'EDITED').length} / ${records.filter((r) => r.recordStatus === 'CANCELLED').length}`],
    ],
    tables: [
      {
        name: 'Records',
        columns: [
          { header: 'Date', key: 'date', type: 'date', width: 13, pdfWidth: 58 },
          { header: 'Time', key: 'time', type: 'time', width: 11, pdfWidth: 48 },
          { header: 'Employee', key: 'name', width: 24, pdfWidth: 82 },
          { header: 'Code', key: 'code', width: 13, pdfWidth: 64 },
          { header: 'Type', key: 'type', width: 11, tone: true, pdfWidth: 50 },
          { header: 'Source', key: 'source', width: 13, pdfWidth: 58 },
          { header: 'Status', key: 'status', width: 10, pdfWidth: 44 },
          { header: 'Face', key: 'face', width: 8, align: 'right', pdfWidth: 38 },
          { header: 'Company', key: 'company', width: 30, pdfWidth: 112, pdfMaxChars: 24 },
          { header: 'Department', key: 'department', width: 16, pdfWidth: 58 },
          { header: 'Location', key: 'location', width: 40, pdfMaxChars: 30 },
          { header: 'Reason', key: 'reason', width: 26, pdfMaxChars: 26 },
          { header: 'Record ID', key: 'id', type: 'number', width: 10, excelOnly: true },
        ],
        rows: records.map((r) => ({
          id: r.id,
          date: r.attendanceDate ?? attendanceTimeOf(r),
          time: attendanceTimeOf(r),
          name: employeeName(r),
          code: employeeCode(r),
          type: enumLabel(ATTENDANCE_TYPE, r.attendanceType),
          rawType: r.attendanceType,
          source: enumLabel(ATTENDANCE_SOURCE, r.attendanceSource),
          status: enumLabel(RECORD_STATUS, r.recordStatus),
          face: r.faceSimilarity != null ? formatSimilarity(r.faceSimilarity) : '',
          company: companyNameOf(r),
          department: departmentNameOf(r),
          location: r.reportedWorkLocation || r.locationAddress || '',
          reason: r.cancellationReason || r.reason || '',
        })),
        rowTone: (r) => TYPE_TONE[r.rawType] ?? null,
      },
    ],
  };
}

/** Missed check-out tab */
export function missedReport(rows, filters, cutoffLabel) {
  if (!rows.length) return null;
  return {
    fileName: `Missed_checkouts_${fileRange(filters)}`,
    title: 'Missed check-outs',
    subtitle: `${rangeLabel(filters.fromDate, filters.toDate)} · listed after ${cutoffLabel}`,
    orientation: 'landscape',
    meta: filterMeta(filters, [['Counted after', cutoffLabel]]),
    stats: [
      ['Missed check-outs', rows.length],
      ['Employees', new Set(rows.map((r) => r.employeeId)).size],
      ['Punched out next morning', rows.filter((r) => r.nextDayCheckout).length],
    ],
    tables: [
      {
        name: 'Missed check-outs',
        columns: [
          { header: 'Date', key: 'day', type: 'date', width: 13 },
          { header: 'Employee', key: 'name', width: 24 },
          { header: 'Code', key: 'code', width: 13 },
          { header: 'First in', key: 'firstIn', type: 'time', width: 11 },
          { header: 'Last check-in', key: 'lastIn', type: 'time', width: 13 },
          { header: 'Punches', key: 'punches', type: 'number', width: 9 },
          { header: 'Open for', key: 'open', type: 'duration', width: 11 },
          { header: 'Next morning out', key: 'next', type: 'time', width: 16, tone: true },
          { header: 'Company', key: 'company', width: 30 },
          { header: 'Department', key: 'department', width: 16 },
        ],
        rows: rows.map((r) => ({
          day: r.day,
          name: employeeName(r),
          code: employeeCode(r),
          firstIn: r.firstIn,
          lastIn: r.lastIn,
          punches: r.punches,
          open: r.openSeconds,
          next: r.nextDayCheckout ? attendanceTimeOf(r.nextDayCheckout) : null,
          hasNext: !!r.nextDayCheckout,
          company: companyNameOf(r),
          department: departmentNameOf(r),
        })),
        rowTone: (r) => (r.hasNext ? 'warning' : null),
      },
    ],
  };
}
