import { formatDateTime, formatDuration } from '@/shared/utils/format';
import { getTimeZone, offsetLabel, timeZoneInfo } from '@/shared/time/timezone';
import { GROUP_BY, totalsOf } from './buildReport';
import { rowToneOf, totalsRow } from './reportColumns';

const pct = (v) => (v == null ? '—' : `${Math.round(v * 10) / 10}%`);

/** Headline numbers shown as stat boxes (PDF) and on the Excel summary sheet */
export function headlineStats(totals, layout) {
  if (layout === 'summary') {
    return [
      ['Employees', String(totals.employees)],
      ['Present days', String(totals.presentDays)],
      ['Absent days', String(totals.absentDays)],
      ['Attendance', pct(totals.attendancePct)],
      ['Hours worked', formatDuration(totals.worked)],
      ['Avg per day', formatDuration(totals.avgPerDay)],
      ['Overtime', `${formatDuration(totals.overtime)} · ${totals.overtimeDays} days`],
      ['Missed check-outs', String(totals.missedCheckouts)],
    ];
  }
  return [
    ['Employees', String(totals.employees)],
    [layout === 'daily' ? 'Present' : 'Present days', String(totals.present)],
    [layout === 'daily' ? 'Absent' : 'Absent days', String(totals.absent)],
    ['Attendance', pct(totals.attendancePct)],
    ['Hours worked', formatDuration(totals.worked)],
    ['Avg per day', formatDuration(totals.avgPerDay)],
    ['Overtime', `${formatDuration(totals.overtime)} · ${totals.overtimeDays} days`],
    ['Missed check-outs', String(totals.missedCheckouts)],
  ];
}

const GROUP_SUMMARY_COLUMNS = (groupBy, layout) => [
  { key: 'group', header: GROUP_BY[groupBy].label, width: 30, pdfMaxChars: 34 },
  ...(groupBy === 'department' ? [{ key: 'company', header: 'Company', width: 28, pdfMaxChars: 28 }] : []),
  { key: 'employees', header: 'Employees', type: 'number', width: 11, total: true },
  { key: 'present', header: layout === 'daily' ? 'Present' : 'Present days', type: 'number', width: 12, total: true },
  { key: 'absent', header: layout === 'daily' ? 'Absent' : 'Absent days', type: 'number', width: 12, total: true },
  { key: 'attendancePct', header: 'Attendance', type: 'percent', width: 11 },
  { key: 'worked', header: 'Worked', type: 'duration', width: 11, total: true },
  { key: 'overtime', header: 'Overtime', type: 'duration', width: 11, total: true },
  { key: 'missedCheckouts', header: 'Missed check-outs', type: 'number', width: 16, total: true },
];

/** One row per group — used for the "By company / By department" table */
export function groupSummaryRows(groups, layout) {
  return groups.map((g) => {
    const t = totalsOf(g.rows, layout);
    return {
      key: g.key,
      group: g.label,
      company: g.sub ?? '',
      employees: t.employees,
      present: layout === 'summary' ? t.presentDays : t.present,
      absent: layout === 'summary' ? t.absentDays : t.absent,
      attendancePct: t.attendancePct,
      worked: t.worked,
      overtime: t.overtime,
      missedCheckouts: t.missedCheckouts,
      _working: layout === 'summary' ? t.workingDays : null,
    };
  });
}

/**
 * Report object for shared/export/exporters.js.
 * Grouped reports get a "By …" table first, then one table (Excel sheet / PDF section) per group.
 */
export function buildExportReport({ title, periodLabel, fileName, meta, layout, groupBy, groups, cols, totals, stats, rowTone: toneOverride, groupTable, singleName }) {
  const tz = getTimeZone();
  const tables = [];
  const rowTone = toneOverride ?? rowToneOf(layout);
  const grouped = groupBy !== 'none' && groups.length > 0 && groups[0].label != null;

  if (grouped && groupTable) {
    tables.push({ name: `By ${GROUP_BY[groupBy].label.toLowerCase()}`, ...groupTable(groups) });
  } else if (grouped) {
    const summaryCols = GROUP_SUMMARY_COLUMNS(groupBy, layout);
    const rows = groupSummaryRows(groups, layout);
    const t = totalsRow(summaryCols, rows, 'groups');
    const allWorking = rows.reduce((s, r) => s + (r._working ?? 0), 0);
    t.attendancePct = layout === 'summary' ? (allWorking ? ((allWorking - t.absent) / allWorking) * 100 : null) : totals.attendancePct;
    t.employees = totals.employees;
    tables.push({ name: `By ${GROUP_BY[groupBy].label.toLowerCase()}`, columns: summaryCols, rows, totals: t });
  }

  for (const g of groups) {
    tables.push({
      name: grouped ? (g.sub && groupBy === 'department' ? `${g.label} (${g.sub})` : g.label) : (singleName ?? (layout === 'summary' ? 'Employees' : layout === 'daily' ? 'Attendance' : 'Days')),
      columns: cols,
      rows: g.rows,
      rowTone,
      totals: g.rows.length ? totalsRow(cols, g.rows, layout) : undefined,
    });
  }

  return {
    fileName,
    title,
    subtitle: periodLabel,
    meta: [
      ...meta,
      ['Time zone', `${timeZoneInfo(tz).country} (${offsetLabel(tz)})`],
      ['Generated', formatDateTime(new Date())],
    ],
    stats: stats ?? headlineStats(totals, layout),
    tables,
    orientation: 'landscape',
  };
}
