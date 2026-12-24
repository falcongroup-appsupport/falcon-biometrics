import { differenceInCalendarDays, parseISO } from 'date-fns';
import { companyIdOf, companyNameOf, departmentIdOf, departmentNameOf, employeeCode, employeeIdOf, employeeName } from '@/shared/utils/entity';
import { SUSPENSION_STATUS } from '@/modules/access/utils/accessUtils';

/**
 * Vacation / suspension report rows: one row per suspension that touches the period.
 * Employee details come from the approved-employee list, falling back to what the report itself sends.
 */
export function vacationRows({ suspensions, employees, from, to }) {
  const byId = new Map((employees ?? []).map((e) => [String(e.id), e]));
  return suspensions
    .filter((s) => s.startDate && s.lastDay && s.startDate <= to && s.lastDay >= from)
    .map((s) => {
      const id = s.employeeId ?? employeeIdOf(s);
      const e = byId.get(String(id)) ?? s;
      const a = s.startDate > from ? s.startDate : from;
      const b = s.lastDay < to ? s.lastDay : to;
      return {
        key: String(s.id ?? `${id}-${s.startDate}`),
        employeeId: id,
        employee: employeeName(e) || employeeName(s) || `Employee #${id}`,
        code: employeeCode(e) || employeeCode(s),
        companyId: companyIdOf(e),
        company: companyNameOf(e),
        departmentId: departmentIdOf(e),
        department: departmentNameOf(e),
        designation: e.designation ?? '',
        startDate: s.startDate,
        endDate: s.endDate,
        lastDay: s.lastDay,
        days: s.days,
        daysInPeriod: b >= a ? differenceInCalendarDays(parseISO(b), parseISO(a)) + 1 : 0,
        status: s.status,
        statusLabel: SUSPENSION_STATUS[s.status]?.label ?? s.status,
        reason: s.reason,
        resumedAt: s.resumedAt,
        resumeReason: s.resumeReason ?? '',
        // for the shared status filter / grouping helpers
        present: s.status === 'ACTIVE',
        absent: false,
        leave: true,
      };
    })
    .sort((x, y) => x.startDate.localeCompare(y.startDate) || x.employee.localeCompare(y.employee));
}

export const VACATION_STATUS_FILTER = [
  { value: 'all', label: 'All' },
  { value: 'ACTIVE', label: 'On vacation now' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'RESUMED', label: 'Resumed early' },
];

export const filterVacations = (rows, status) => (status === 'all' ? rows : rows.filter((r) => r.status === status));

export const VACATION_COLUMNS = [
  { key: 'employee', header: 'Employee', width: 26, pdfMaxChars: 26 },
  { key: 'code', header: 'Code', width: 14 },
  { key: 'company', header: 'Company', width: 28, pdfMaxChars: 24 },
  { key: 'department', header: 'Department', width: 22, pdfMaxChars: 20 },
  { key: 'startDate', header: 'From', type: 'date', width: 13 },
  { key: 'endDate', header: 'Planned to', type: 'date', width: 13 },
  { key: 'lastDay', header: 'Last day', type: 'date', width: 13 },
  { key: 'days', header: 'Days', type: 'number', width: 8, total: true },
  { key: 'daysInPeriod', header: 'In period', type: 'number', width: 10, total: true },
  { key: 'statusLabel', header: 'Status', width: 15, tone: true },
  { key: 'reason', header: 'Reason', width: 30, pdfMaxChars: 34 },
  { key: 'resumeReason', header: 'Resume note', width: 26, pdfMaxChars: 26, excelOnly: true },
];

export const vacationColumnsFor = (groupBy) =>
  VACATION_COLUMNS.filter((c) => !(groupBy === 'company' && c.key === 'company') && !(groupBy === 'department' && (c.key === 'department' || c.key === 'company')));

export const vacationTone = (r) => ({ ACTIVE: 'warning', UPCOMING: 'info', COMPLETED: 'muted', RESUMED: 'success', CANCELLED: 'muted' })[r.status] ?? null;

export function vacationTotals(rows) {
  return {
    employees: new Set(rows.map((r) => r.employeeId)).size,
    vacations: rows.length,
    days: rows.reduce((s, r) => s + (r.days || 0), 0),
    daysInPeriod: rows.reduce((s, r) => s + (r.daysInPeriod || 0), 0),
    active: rows.filter((r) => r.status === 'ACTIVE').length,
    upcoming: rows.filter((r) => r.status === 'UPCOMING').length,
    resumed: rows.filter((r) => r.status === 'RESUMED').length,
  };
}
