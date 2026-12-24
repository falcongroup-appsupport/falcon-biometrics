import { useMemo, useState } from 'react';
import { endOfMonth, format, parseISO } from 'date-fns';
import { CalendarClock, CalendarCheck2, CalendarDays, CalendarRange, CircleCheck, CircleX, Clock, FileBarChart, Hourglass, Palmtree, Printer, RotateCcw, Timer, Users } from 'lucide-react';
import { addMonths, startOfMonth } from 'date-fns';
import { toast } from 'sonner';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card, CardHeader } from '@/shared/ui/Card';
import { StatCard } from '@/shared/ui/StatCard';
import { Button } from '@/shared/ui/Button';
import { Skeleton } from '@/shared/ui/Spinner';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { SearchInput, Select } from '@/shared/forms/Fields';
import { DateNavigator, FromToNavigator, MonthNavigator } from '@/shared/forms/DateNavigator';
import { ExportButtons } from '@/shared/export/ExportButtons';
import { cn } from '@/shared/utils/cn';
import { currentMonthISO, formatDuration, todayISO } from '@/shared/utils/format';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { useReportData } from '../hooks/useReportData';
import { ReportTable } from '../components/ReportTable';
import { GROUP_BY, MAX_RANGE_DAYS, dayRows, daysBetween, filterByKeyword, filterByStatus, groupRows, sortRows, summaryRows, totalsOf } from '../utils/buildReport';
import { columnsFor } from '../utils/reportColumns';
import { buildExportReport } from '../utils/reportExport';
import { VACATION_STATUS_FILTER, filterVacations, vacationColumnsFor, vacationRows, vacationTone, vacationTotals } from '../utils/vacationReport';
import { useApprovedEmployees } from '@/modules/employees/hooks/useEmployees';
import { useSuspensionReport } from '@/modules/access/hooks/useAccess';
import { accessApi } from '@/modules/access/api/accessApi';
import { SUSPENSION_STATUS } from '@/modules/access/utils/accessUtils';
import { getErrorMessage } from '@/shared/api/apiUtils';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';

const REPORT_TYPES = [
  { value: 'daily', label: 'Daily', icon: CalendarDays, hint: 'One day, one row per employee' },
  { value: 'monthly', label: 'Monthly', icon: CalendarCheck2, hint: 'A calendar month' },
  { value: 'custom', label: 'Custom dates', icon: CalendarRange, hint: 'Any From → To range' },
  { value: 'vacations', label: 'Vacations', icon: Palmtree, hint: "Who's away — any dates" },
];

const STATUS = [
  { value: 'all', label: 'All employees' },
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'leave', label: 'On vacation' },
];

const STATUS_HINT = {
  daily: { all: 'Everyone, present or not', present: 'Checked in on the day', absent: 'Did not check in on a working day', leave: 'On vacation / suspended that day' },
  days: { all: 'Every employee, every day', present: 'Only days they checked in', absent: 'Only working days they missed', leave: 'Only their vacation days' },
  summary: { all: 'Every employee', present: 'Checked in at least once', absent: 'Missed at least one working day', leave: 'Had at least one vacation day' },
};

const LAYOUTS = [
  { value: 'summary', label: 'Summary', hint: 'One row per employee' },
  { value: 'days', label: 'Day by day', hint: 'One row per employee per day' },
];

const today = () => todayISO();
const initialRange = () => ({ from: `${currentMonthISO()}-01`, to: today() });
const monthRange = (offset = 0) => {
  const m = startOfMonth(addMonths(parseISO(`${currentMonthISO()}-01`), offset));
  return { from: format(m, 'yyyy-MM-dd'), to: format(endOfMonth(m), 'yyyy-MM-dd') };
};
const VACATION_QUICK = () => [
  { label: 'This month', ...monthRange(0) },
  { label: 'Next month', ...monthRange(1) },
  { label: 'Last month', ...monthRange(-1) },
  { label: 'Next 3 months', from: monthRange(0).from, to: monthRange(2).to },
];
const VACATION_MAX = () => format(addMonths(parseISO(today()), 24), 'yyyy-MM-dd');
const initialFilters = { companyId: '', departmentId: '', status: 'all', groupBy: 'none', layout: 'summary' };
const PAGE = 300;

/** Small segmented control used in the filter card */
function Pills({ label, options, value, onChange }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-medium text-ink-muted">{label}</p>
      <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            title={o.hint}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
              value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const pct = (v) => (v == null ? '—' : `${Math.round(v * 10) / 10}%`);

export default function ReportsPage() {
  // Kept when you leave the page and come back — "Reset" clears them
  const [type, setType] = usePersistentState('reports.type', 'daily');
  const [date, setDate] = usePersistentState('reports.date', today());
  const [month, setMonth] = usePersistentState('reports.month', currentMonthISO());
  const [range, setRange] = usePersistentState('reports.range', initialRange());
  const [filters, setFilters] = usePersistentState('reports.filters', initialFilters);
  const [keyword, setKeyword] = usePersistentState('reports.keyword', '');
  const [vacRange, setVacRange] = usePersistentState('reports.vacRange', monthRange(0));
  const [vacStatus, setVacStatus] = usePersistentState('reports.vacStatus', 'all');
  const [limit, setLimit] = useState(PAGE);
  const [printing, setPrinting] = useState(false);
  const { user } = useAuth();
  const canVacations = can(user, 'access');
  const reportTypes = REPORT_TYPES.filter((rt) => rt.value !== 'vacations' || canVacations);

  const setFilter = (k, v) => {
    setLimit(PAGE);
    setFilters((f) => ({ ...f, [k]: v, ...(k === 'companyId' ? { departmentId: '' } : {}) }));
  };
  const reset = () => {
    setType('daily');
    setDate(today());
    setMonth(currentMonthISO());
    setRange(initialRange());
    setFilters(initialFilters);
    setKeyword('');
    setVacRange(monthRange(0));
    setVacStatus('all');
    setLimit(PAGE);
  };

  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(filters.companyId);

  // Period
  const isVacation = type === 'vacations' && canVacations;
  const period = useMemo(() => {
    if (isVacation) {
      const sameYear = vacRange.from.slice(0, 4) === vacRange.to.slice(0, 4);
      return {
        from: vacRange.from,
        to: vacRange.to,
        label: `${format(parseISO(vacRange.from), sameYear ? 'dd MMM' : 'dd MMM yyyy')} – ${format(parseISO(vacRange.to), 'dd MMM yyyy')}`,
        file: `${vacRange.from}_to_${vacRange.to}`,
      };
    }
    if (type === 'daily') return { from: date, to: date, label: format(parseISO(date), 'EEEE, dd MMMM yyyy'), file: date };
    if (type === 'monthly') {
      const first = parseISO(`${month}-01`);
      return { from: `${month}-01`, to: format(endOfMonth(first), 'yyyy-MM-dd'), label: format(first, 'MMMM yyyy'), file: month };
    }
    const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
    return {
      from: range.from,
      to: range.to,
      label: `${format(parseISO(range.from), sameYear ? 'dd MMM' : 'dd MMM yyyy')} – ${format(parseISO(range.to), 'dd MMM yyyy')}`,
      file: `${range.from}_to_${range.to}`,
    };
  }, [type, date, month, range, vacRange, isVacation]);

  const rangeDays = daysBetween(period.from, period.to).length;
  const rangeError = (type === 'custom' || isVacation) && rangeDays > MAX_RANGE_DAYS ? `Pick ${MAX_RANGE_DAYS} days or fewer — this range is ${rangeDays} days.` : null;
  const layout = isVacation ? 'vacations' : type === 'daily' ? 'daily' : filters.layout;

  const attendance = useReportData({ from: period.from, to: period.to, companyId: filters.companyId, departmentId: filters.departmentId, enabled: !rangeError && !isVacation });
  // Vacation report: GET /access/suspensions/report?from&to (+ employee details from the approved list)
  const vacations = useSuspensionReport({ from: period.from, to: period.to, enabled: isVacation && !rangeError });
  const approved = useApprovedEmployees();
  const data = isVacation
    ? {
        isLoading: vacations.isLoading || approved.isLoading,
        isFetching: vacations.isFetching,
        error: vacations.error,
        refetch: vacations.refetch,
        info: null,
        capped: false,
        futureOnly: false,
      }
    : attendance;

  // Rows → filters → groups
  const view = useMemo(() => {
    if (isVacation) {
      if (!vacations.data || (approved.isLoading && !approved.data)) return null;
      const all = vacationRows({ suspensions: vacations.data, employees: approved.data, from: period.from, to: period.to });
      const scoped = all.filter(
        (r) => (!filters.companyId || String(r.companyId) === String(filters.companyId)) && (!filters.departmentId || String(r.departmentId) === String(filters.departmentId)),
      );
      const rows = filterByKeyword(filterVacations(scoped, vacStatus), keyword);
      return { rows, groups: groupRows(rows, filters.groupBy), totals: vacationTotals(rows) };
    }
    if (!data.employeeDays) return null;
    const base = layout === 'summary' ? summaryRows(data.employeeDays) : dayRows(data.employeeDays);
    const rows = sortRows(filterByKeyword(filterByStatus(base, filters.status), keyword));
    return { rows, groups: groupRows(rows, filters.groupBy), totals: totalsOf(rows, layout === 'summary' ? 'summary' : 'days') };
  }, [isVacation, vacations.data, approved.data, approved.isLoading, period.from, period.to, filters.companyId, filters.departmentId, vacStatus, data.employeeDays, layout, filters.status, filters.groupBy, keyword]);

  const cols = isVacation ? vacationColumnsFor(filters.groupBy) : columnsFor(layout, filters.groupBy);
  const companyLabel = companies.options.find((o) => o.value === String(filters.companyId))?.label;
  const departmentLabel = departments.options.find((o) => o.value === String(filters.departmentId))?.label;
  const typeLabel = REPORT_TYPES.find((t) => t.value === type).label;
  const statusLabel = isVacation
    ? VACATION_STATUS_FILTER.find((s) => s.value === vacStatus)?.label ?? 'All'
    : (STATUS.find((s) => s.value === filters.status) ?? STATUS[0]).label;
  const title = isVacation ? 'Vacation report' : `${type === 'custom' ? 'Attendance' : `${typeLabel} attendance`} report`;

  const vacationGroupTable = (groups) => {
    const columns = [
      { key: 'group', header: GROUP_BY[filters.groupBy].label, width: 30, pdfMaxChars: 34 },
      { key: 'employees', header: 'Employees', type: 'number', width: 11, total: true },
      { key: 'vacations', header: 'Vacations', type: 'number', width: 11, total: true },
      { key: 'days', header: 'Days', type: 'number', width: 9, total: true },
      { key: 'daysInPeriod', header: 'In period', type: 'number', width: 10, total: true },
    ];
    const rows = groups.map((g) => ({ key: g.key, group: g.sub ? `${g.label} (${g.sub})` : g.label, ...vacationTotals(g.rows) }));
    const all = vacationTotals(groups.flatMap((g) => g.rows));
    return { columns, rows, totals: { employees: all.employees, vacations: all.vacations, days: all.days, daysInPeriod: all.daysInPeriod } };
  };

  const printVacations = async () => {
    // Open the window straight away (before the request) so the browser doesn't block it
    const win = window.open('', '_blank');
    if (!win) return toast.error('Allow pop-ups for this site to print');
    win.document.write('<p style="font:14px system-ui;padding:24px">Loading the printable report…</p>');
    setPrinting(true);
    try {
      const html = await accessApi.suspensionPrint({ from: period.from, to: period.to });
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 400);
    } catch (e) {
      win.close();
      toast.error(getErrorMessage(e, 'Could not load the printable report'));
    } finally {
      setPrinting(false);
    }
  };

  const getReport = () => {
    if (!view?.rows.length) return null;
    const scope = [companyLabel, departmentLabel].filter(Boolean).join('_');
    if (isVacation) {
      const vt = view.totals;
      return buildExportReport({
        title,
        periodLabel: [period.label, companyLabel, departmentLabel].filter(Boolean).join(' · '),
        fileName: ['Vacations', period.file, scope || null, vacStatus !== 'all' ? statusLabel.replace(/\s+/g, '_') : null].filter(Boolean).join('_'),
        meta: [
          ['Report', 'Vacations / attendance suspensions'],
          ['Period', period.label],
          ['Company', companyLabel ?? 'All companies'],
          ['Department', departmentLabel ?? 'All departments'],
          ['Status', statusLabel],
          ['Grouped by', GROUP_BY[filters.groupBy].label],
          ...(keyword.trim() ? [['Search', keyword.trim()]] : []),
        ],
        layout,
        groupBy: filters.groupBy,
        groups: view.groups,
        cols,
        totals: vt,
        stats: [
          ['Employees', String(vt.employees)],
          ['Vacations', String(vt.vacations)],
          ['Days in period', String(vt.daysInPeriod)],
          ['Total days', String(vt.days)],
          ['On vacation now', String(vt.active)],
          ['Upcoming', String(vt.upcoming)],
          ['Resumed early', String(vt.resumed)],
        ],
        rowTone: vacationTone,
        groupTable: vacationGroupTable,
        singleName: 'Vacations',
      });
    }
    return buildExportReport({
      title,
      periodLabel: [period.label, companyLabel, departmentLabel].filter(Boolean).join(' · '),
      fileName: ['Attendance', type === 'custom' ? 'Custom' : typeLabel, layout === 'days' ? 'Day_by_day' : null, period.file, scope || null, filters.status !== 'all' ? statusLabel : null]
        .filter(Boolean)
        .join('_'),
      meta: [
        ['Report', `${typeLabel}${type !== 'daily' ? ` · ${LAYOUTS.find((l) => l.value === layout).label}` : ''}`],
        ['Period', period.label],
        ['Company', companyLabel ?? 'All companies'],
        ['Department', departmentLabel ?? 'All departments'],
        ['Employees', `${statusLabel} — ${STATUS_HINT[layout][filters.status]}`],
        ['Grouped by', GROUP_BY[filters.groupBy].label],
        ...(keyword.trim() ? [['Search', keyword.trim()]] : []),
        ...(data.capped ? [['Note', `Counted up to today (${format(parseISO(today()), 'dd MMM yyyy')})`]] : []),
      ],
      layout,
      groupBy: filters.groupBy,
      groups: view.groups,
      cols,
      totals: view.totals,
    });
  };

  const t = view?.totals;
  const statsLayout = layout === 'summary';
  const loading = data.isLoading || (!view && !data.error && !rangeError && !data.futureOnly);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Attendance for a day, a month or any dates, and vacations — by company or department, ready for Excel and PDF."
        icon={FileBarChart}
        actions={<ExportButtons getReport={getReport} disabled={!view?.rows.length} size="md" />}
      />

      {/* Report setup */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          {reportTypes.map((rt) => {
            const Icon = rt.icon;
            const active = type === rt.value;
            return (
              <button
                key={rt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setType(rt.value);
                  setLimit(PAGE);
                }}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none',
                  active ? 'border-brand-600 bg-brand-600 text-white shadow-sm' : 'border-line bg-surface text-ink hover:bg-surface-2',
                )}
              >
                <Icon className={cn('size-4', active ? 'text-lime-signal' : 'text-brand-600 dark:text-brand-400')} aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold">{rt.label}</span>
                  <span className={cn('block text-[11px]', active ? 'text-white/75' : 'text-ink-muted')}>{rt.hint}</span>
                </span>
              </button>
            );
          })}

          <div className="ml-auto w-full lg:w-auto">
            {type === 'daily' && <DateNavigator date={date} onChange={(v) => { setDate(v); setLimit(PAGE); }} />}
            {type === 'monthly' && <MonthNavigator month={month} onChange={(v) => { setMonth(v); setLimit(PAGE); }} />}
            {type === 'custom' && <FromToNavigator from={range.from} to={range.to} onChange={(v) => { setRange(v); setLimit(PAGE); }} />}
            {isVacation && (
              <FromToNavigator from={vacRange.from} to={vacRange.to} maxDate={VACATION_MAX()} quick={VACATION_QUICK()} onChange={(v) => { setVacRange(v); setLimit(PAGE); }} />
            )}
          </div>
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-end">
          <Select label="Company" placeholder="All companies" options={companies.options} value={filters.companyId} onChange={(e) => setFilter('companyId', e.target.value)} />
          <Select label="Department" placeholder="All departments" options={departments.options} value={filters.departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} />
          <div className="sm:col-span-2 xl:col-span-2">
            <p className="mb-1.5 text-xs font-medium text-ink-muted">Search</p>
            <SearchInput value={keyword} onChange={(v) => { setKeyword(v); setLimit(PAGE); }} placeholder="Name, code, designation…" />
          </div>
          <Button variant="secondary" icon={RotateCcw} onClick={reset} className="h-10 sm:col-span-2 xl:col-span-1">
            Reset
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-t border-line px-4 py-4">
          {isVacation ? (
            <div>
              <Pills label="Status" options={VACATION_STATUS_FILTER} value={vacStatus} onChange={(v) => { setVacStatus(v); setLimit(PAGE); }} />
              <p className="mt-1.5 text-[11px] text-ink-faint">Vacations that overlap the period, past and upcoming</p>
            </div>
          ) : (
            <div>
              <Pills label="Employees" options={STATUS} value={filters.status} onChange={(v) => setFilter('status', v)} />
              <p className="mt-1.5 text-[11px] text-ink-faint">{STATUS_HINT[layout]?.[filters.status]}</p>
            </div>
          )}
          <div>
            <Pills
              label="Group by"
              options={Object.entries(GROUP_BY).map(([value, g]) => ({ value, label: value === 'none' ? 'None' : g.label }))}
              value={filters.groupBy}
              onChange={(v) => setFilter('groupBy', v)}
            />
            <p className="mt-1.5 text-[11px] text-ink-faint">{filters.groupBy === 'none' ? 'One list' : `A section and subtotal per ${GROUP_BY[filters.groupBy].label.toLowerCase()}`}</p>
          </div>
          {type !== 'daily' && !isVacation && (
            <div>
              <Pills label="Layout" options={LAYOUTS} value={filters.layout} onChange={(v) => setFilter('layout', v)} />
              <p className="mt-1.5 text-[11px] text-ink-faint">{LAYOUTS.find((l) => l.value === filters.layout).hint}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Headline numbers */}
      {isVacation ? (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <StatCard icon={Users} tone="brand" label="Employees" value={t?.employees ?? '—'} hint="With a vacation in the period" loading={loading} />
          <StatCard icon={Palmtree} tone="warning" label="On vacation now" value={t?.active ?? '—'} hint="Check-in blocked today" loading={loading} delay={0.03} />
          <StatCard icon={CalendarClock} tone="info" label="Upcoming" value={t?.upcoming ?? '—'} hint="Starting later" loading={loading} delay={0.06} />
          <StatCard icon={CalendarRange} tone="neutral" label="Days in period" value={t?.daysInPeriod ?? '—'} hint={t ? `${t.vacations} vacation${t.vacations === 1 ? '' : 's'} · ${t.days} days in total` : ' '} loading={loading} delay={0.09} />
          <StatCard icon={CircleCheck} tone="success" label="Resumed early" value={t?.resumed ?? '—'} hint="Came back before the planned end" loading={loading} delay={0.12} />
        </div>
      ) : (
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Users} tone="brand" label="Employees" value={t?.employees ?? '—'} hint={companyLabel ?? 'All companies'} loading={loading} />
        <StatCard
          icon={CircleCheck}
          tone="success"
          label={statsLayout || type !== 'daily' ? 'Present days' : 'Present'}
          value={t ? (statsLayout ? t.presentDays : t.present) : '—'}
          hint={type === 'daily' && t?.stillIn ? `${t.stillIn} still checked in` : 'Checked in'}
          loading={loading}
          delay={0.03}
        />
        <StatCard
          icon={CircleX}
          tone="danger"
          label={statsLayout || type !== 'daily' ? 'Absent days' : 'Absent'}
          value={t ? (statsLayout ? t.absentDays : t.absent) : '—'}
          hint={t?.leaveDays ? `Working days missed · ${t.leaveDays} vacation day${t.leaveDays === 1 ? '' : 's'} not counted` : 'Working days missed'}
          loading={loading}
          delay={0.06}
        />
        <StatCard icon={CalendarCheck2} tone="info" label="Attendance" value={t ? pct(t.attendancePct) : '—'} hint="Of working days (Sunday off)" loading={loading} delay={0.09} />
        <StatCard icon={Clock} tone="neutral" label="Hours worked" value={t ? formatDuration(t.worked) : '—'} hint={t ? `avg ${formatDuration(t.avgPerDay)} / day` : ' '} loading={loading} delay={0.12} />
        <StatCard
          icon={Hourglass}
          tone="warning"
          label="Overtime"
          value={t ? formatDuration(t.overtime) : '—'}
          hint={t ? `${t.overtimeDays} day${t.overtimeDays === 1 ? '' : 's'} over 10h · ${t.missedCheckouts} missed check-out${t.missedCheckouts === 1 ? '' : 's'}` : ' '}
          loading={loading}
          delay={0.15}
        />
      </div>
      )}

      {/* Report */}
      <Card>
        <CardHeader
          icon={FileBarChart}
          title={`${title} · ${period.label}`}
          description={[
            companyLabel ?? 'All companies',
            departmentLabel ?? (filters.companyId ? 'All departments' : null),
            statusLabel,
            filters.groupBy !== 'none' && `grouped by ${GROUP_BY[filters.groupBy].label.toLowerCase()}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          chip={view ? `${view.rows.length} ${isVacation ? (view.rows.length === 1 ? 'vacation' : 'vacations') : layout === 'summary' || layout === 'daily' ? (view.rows.length === 1 ? 'employee' : 'employees') : view.rows.length === 1 ? 'row' : 'rows'}` : undefined}
          actions={
            <>
              {data.isFetching && view ? <Timer className="size-4 animate-pulse text-ink-faint" aria-label="Refreshing" /> : null}
              {isVacation && (
                <Button size="sm" variant="secondary" icon={Printer} loading={printing} onClick={printVacations} title="The server's printable suspension report for these dates">
                  Print
                </Button>
              )}
            </>
          }
        />

        {data.employeesError && (
          <div className="px-5 pt-4">
            <ErrorBanner
              error={data.employeesError}
              onRetry={data.refetch}
              title="Could not load the employee list — showing employees from the attendance records only, so absent employees are missing"
            />
          </div>
        )}
        {rangeError ? (
          <EmptyState icon={CalendarRange} title="Range too long" description={rangeError} className="py-14" />
        ) : data.futureOnly ? (
          <EmptyState icon={CalendarRange} title="Nothing yet" description="This period hasn't started — pick today or an earlier date." className="py-14" />
        ) : data.error ? (
          <div className="p-5">
            <ErrorBanner error={data.error} onRetry={data.refetch} title="Could not build the report" />
          </div>
        ) : loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 rounded-lg" />
            ))}
          </div>
        ) : !view.rows.length ? (
          <EmptyState
            icon={isVacation ? Palmtree : Users}
            title={isVacation ? 'No vacations in this period' : 'No employees match'}
            description={
              data.info
                ? `Loaded ${data.info.records} attendance records and ${data.info.employees} approved employees for ${period.label}${
                    data.info.attendanceOff ? ` (${data.info.attendanceOff} have attendance switched off)` : ''
                  }. Try another company, department or status — or clear the search.`
                : 'Try another company, department or status — or clear the search.'
            }
            action={
              <Button variant="secondary" icon={RotateCcw} onClick={reset}>
                Reset filters
              </Button>
            }
            className="py-14"
          />
        ) : (
          <>
            <ReportTable
              cols={cols}
              groups={view.groups}
              layout={layout}
              limit={limit}
              statusMeta={isVacation ? SUSPENSION_STATUS : undefined}
              groupSummary={
                isVacation
                  ? (rows) => {
                      const v = vacationTotals(rows);
                      return `${v.employees} employee${v.employees === 1 ? '' : 's'} · ${v.vacations} vacation${v.vacations === 1 ? '' : 's'} · ${v.daysInPeriod} days in period`;
                    }
                  : undefined
              }
            />
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-ink-muted">
              <span>
                {data.info && (
                  <span className="mr-1 font-mono text-[11px] text-ink-faint">
                    {data.info.records} records · {data.info.people} employees
                    {data.info.attendanceOff > 0 && ` · ${data.info.attendanceOff} with attendance off left out`} ·
                  </span>
                )}
                {data.capped && `Counted up to today, ${format(parseISO(today()), 'dd MMM')}. `}
                {view.rows.length > limit
                  ? `Showing ${limit} of ${view.rows.length} rows — Excel and PDF include all of them.`
                  : 'Excel and PDF contain exactly what you see, with a sheet per group.'}
              </span>
              {view.rows.length > limit && (
                <Button size="sm" variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                  Show {Math.min(PAGE, view.rows.length - limit)} more
                </Button>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
