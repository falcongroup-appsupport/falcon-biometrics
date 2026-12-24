/**
 * Report columns — one list drives the on-screen table, the Excel sheets and the PDF.
 *
 * To add a field later: compute it in buildReport.js (dayRows / summaryRows), then add one entry here.
 *   key       field on the row
 *   header    column title
 *   type      text | number | date | time | duration | percent  (formatting on screen and in the files)
 *   layouts   which reports show it: daily (one day), days (day by day), summary (one row per employee)
 *   width     Excel column width (characters)
 *   tone      colour the cell by the row's status
 *   pdfMaxChars / pdfWidth / excelOnly — see shared/export/exporters.js
 *   total     sum this column in the totals row
 */
export const REPORT_COLUMNS = [
  { key: 'date', header: 'Date', type: 'date', layouts: ['days'], width: 13 },
  { key: 'weekday', header: 'Day', layouts: ['days'], width: 6 },
  { key: 'employee', header: 'Employee', layouts: ['daily', 'days', 'summary'], width: 26, pdfMaxChars: 26 },
  { key: 'code', header: 'Code', layouts: ['daily', 'days', 'summary'], width: 14 },
  { key: 'designation', header: 'Designation', layouts: ['daily', 'summary'], width: 20, excelOnly: true },
  { key: 'company', header: 'Company', layouts: ['daily', 'days', 'summary'], width: 28, pdfMaxChars: 24 },
  { key: 'department', header: 'Department', layouts: ['daily', 'days', 'summary'], width: 22, pdfMaxChars: 20 },

  // Day rows
  { key: 'statusLabel', header: 'Status', layouts: ['daily', 'days'], width: 11, tone: true },
  { key: 'firstIn', header: 'First in', type: 'time', layouts: ['daily', 'days'], width: 11 },
  { key: 'lastOut', header: 'Last out', type: 'time', layouts: ['daily', 'days'], width: 11 },
  { key: 'worked', header: 'Worked', type: 'duration', layouts: ['daily', 'days', 'summary'], width: 10, total: true },
  { key: 'checkIns', header: 'Check-ins', type: 'number', layouts: ['daily', 'days'], width: 10, total: true },
  { key: 'overtime', header: 'Overtime', type: 'duration', layouts: ['daily', 'days', 'summary'], width: 10, total: true },
  { key: 'note', header: 'Notes', layouts: ['daily', 'days'], width: 26, pdfMaxChars: 30 },

  // Summary rows
  { key: 'workingDays', header: 'Working days', type: 'number', layouts: ['summary'], width: 13, total: true },
  { key: 'presentDays', header: 'Present', type: 'number', layouts: ['summary'], width: 9, total: true },
  { key: 'absentDays', header: 'Absent', type: 'number', layouts: ['summary'], width: 9, total: true, tone: true },
  { key: 'leaveDays', header: 'Vacation days', type: 'number', layouts: ['summary'], width: 13, total: true },
  { key: 'weekOffWorked', header: 'Sundays worked', type: 'number', layouts: ['summary'], width: 15, total: true },
  { key: 'attendancePct', header: 'Attendance', type: 'percent', layouts: ['summary'], width: 11 },
  { key: 'avgPerDay', header: 'Avg / day', type: 'duration', layouts: ['summary'], width: 10 },
  { key: 'overtimeDays', header: 'Overtime days', type: 'number', layouts: ['summary'], width: 13, total: true },
  { key: 'missedCheckouts', header: 'Missed out', type: 'number', layouts: ['summary'], width: 16, total: true },
];

/** Summary columns are ordered for reading: counts first, then hours */
const SUMMARY_ORDER = ['employee', 'code', 'designation', 'company', 'department', 'workingDays', 'presentDays', 'absentDays', 'leaveDays', 'weekOffWorked', 'attendancePct', 'worked', 'avgPerDay', 'overtimeDays', 'overtime', 'missedCheckouts'];

/** Columns for a layout; the grouping column is dropped (it's the section heading instead) */
export function columnsFor(layout, groupBy = 'none') {
  let cols = REPORT_COLUMNS.filter((c) => c.layouts.includes(layout));
  if (layout === 'summary') cols = SUMMARY_ORDER.map((k) => cols.find((c) => c.key === k)).filter(Boolean);
  if (groupBy === 'company') cols = cols.filter((c) => c.key !== 'company');
  if (groupBy === 'department') cols = cols.filter((c) => c.key !== 'department' && c.key !== 'company');
  return cols;
}

/** Row → exporter tone */
export const rowToneOf = (layout) => (row) => {
  if (layout === 'summary') return row.absentDays > 0 ? 'danger' : row.workingDays ? 'success' : null;
  return { PRESENT: 'success', LIVE: 'info', ABSENT: 'danger', WEEK_OFF: 'muted', LEAVE: 'warning' }[row.status] ?? null;
};

/** Totals row for a set of rows (only columns marked `total`; attendance % is recomputed) */
export function totalsRow(cols, rows, layout) {
  const t = {};
  for (const c of cols) if (c.total) t[c.key] = rows.reduce((s, r) => s + (Number(r[c.key]) || 0), 0);
  if (layout === 'summary' && cols.some((c) => c.key === 'attendancePct')) {
    const working = t.workingDays ?? rows.reduce((s, r) => s + r.workingDays, 0);
    const absent = t.absentDays ?? rows.reduce((s, r) => s + r.absentDays, 0);
    t.attendancePct = working ? ((working - absent) / working) * 100 : null;
    const present = rows.reduce((s, r) => s + r.presentDays, 0);
    if (cols.some((c) => c.key === 'avgPerDay')) t.avgPerDay = present ? Math.round(rows.reduce((s, r) => s + r.worked, 0) / present) : 0;
  }
  return t;
}
