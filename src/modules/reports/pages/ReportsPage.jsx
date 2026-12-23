import { useMemo, useState } from 'react';
import { endOfMonth, format, parseISO } from 'date-fns';
import { CalendarCheck2, CalendarDays, CalendarRange, CircleCheck, CircleX, Clock, FileBarChart, Hourglass, RotateCcw, Timer, Users } from 'lucide-react';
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

const REPORT_TYPES = [
  { value: 'daily', label: 'Daily', icon: CalendarDays, hint: 'One day, one row per employee' },
  { value: 'monthly', label: 'Monthly', icon: CalendarCheck2, hint: 'A calendar month' },
  { value: 'custom', label: 'Custom dates', icon: CalendarRange, hint: 'Any From → To range' },
];

const STATUS = [
  { value: 'all', label: 'All employees' },
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
];

const STATUS_HINT = {
  daily: { all: 'Everyone, present or not', present: 'Checked in on the day', absent: 'Did not check in on a working day' },
  days: { all: 'Every employee, every day', present: 'Only days they checked in', absent: 'Only working days they missed' },
  summary: { all: 'Every employee', present: 'Checked in at least once', absent: 'Missed at least one working day' },
};

const LAYOUTS = [
  { value: 'summary', label: 'Summary', hint: 'One row per employee' },
  { value: 'days', label: 'Day by day', hint: 'One row per employee per day' },
];

const today = () => todayISO();
const initialRange = () => ({ from: `${currentMonthISO()}-01`, to: today() });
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
  const [limit, setLimit] = useState(PAGE);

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
    setLimit(PAGE);
  };

  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(filters.companyId);

  // Period
  const period = useMemo(() => {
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
  }, [type, date, month, range]);

  const rangeDays = daysBetween(period.from, period.to).length;
  const rangeError = type === 'custom' && rangeDays > MAX_RANGE_DAYS ? `Pick ${MAX_RANGE_DAYS} days or fewer — this range is ${rangeDays} days.` : null;
  const layout = type === 'daily' ? 'daily' : filters.layout;

  const data = useReportData({ from: period.from, to: period.to, companyId: filters.companyId, departmentId: filters.departmentId, enabled: !rangeError });

  // Rows → filters → groups
  const view = useMemo(() => {
    if (!data.employeeDays) return null;
    const base = layout === 'summary' ? summaryRows(data.employeeDays) : dayRows(data.employeeDays);
    const rows = sortRows(filterByKeyword(filterByStatus(base, filters.status), keyword));
    return { rows, groups: groupRows(rows, filters.groupBy), totals: totalsOf(rows, layout === 'summary' ? 'summary' : 'days') };
  }, [data.employeeDays, layout, filters.status, filters.groupBy, keyword]);

  const cols = columnsFor(layout, filters.groupBy);
  const companyLabel = companies.options.find((o) => o.value === String(filters.companyId))?.label;
  const departmentLabel = departments.options.find((o) => o.value === String(filters.departmentId))?.label;
  const typeLabel = REPORT_TYPES.find((t) => t.value === type).label;
  const statusLabel = STATUS.find((s) => s.value === filters.status).label;
  const title = `${type === 'custom' ? 'Attendance' : `${typeLabel} attendance`} report`;

  const getReport = () => {
    if (!view?.rows.length) return null;
    const scope = [companyLabel, departmentLabel].filter(Boolean).join('_');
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
        description="Attendance for a day, a month or any dates — by company or department, ready for Excel and PDF."
        icon={FileBarChart}
        actions={<ExportButtons getReport={getReport} disabled={!view?.rows.length} size="md" />}
      />

      {/* Report setup */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          {REPORT_TYPES.map((rt) => {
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
          <div>
            <Pills label="Employees" options={STATUS} value={filters.status} onChange={(v) => setFilter('status', v)} />
            <p className="mt-1.5 text-[11px] text-ink-faint">{STATUS_HINT[layout][filters.status]}</p>
          </div>
          <div>
            <Pills
              label="Group by"
              options={Object.entries(GROUP_BY).map(([value, g]) => ({ value, label: value === 'none' ? 'None' : g.label }))}
              value={filters.groupBy}
              onChange={(v) => setFilter('groupBy', v)}
            />
            <p className="mt-1.5 text-[11px] text-ink-faint">{filters.groupBy === 'none' ? 'One list' : `A section and subtotal per ${GROUP_BY[filters.groupBy].label.toLowerCase()}`}</p>
          </div>
          {type !== 'daily' && (
            <div>
              <Pills label="Layout" options={LAYOUTS} value={filters.layout} onChange={(v) => setFilter('layout', v)} />
              <p className="mt-1.5 text-[11px] text-ink-faint">{LAYOUTS.find((l) => l.value === filters.layout).hint}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Headline numbers */}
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
          hint="Working days missed"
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
          chip={view ? `${view.rows.length} ${layout === 'summary' || layout === 'daily' ? 'employees' : 'rows'}` : undefined}
          actions={data.isFetching && view ? <Timer className="size-4 animate-pulse text-ink-faint" aria-label="Refreshing" /> : null}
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
            icon={Users}
            title="No employees match"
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
            <ReportTable cols={cols} groups={view.groups} layout={layout} limit={limit} />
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
