import { useEffect, useMemo, useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { Link, useSearchParams } from 'react-router';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ClipboardPen,
  Clock4,
  Eye,
  Fingerprint,
  LogIn,
  LogOut,
  PencilLine,
  RotateCcw,
  RotateCw,
  Table2,
  Undo2,
  Users,
  XCircle,
} from 'lucide-react';
import { PageHeader, SectionHeading } from '@/shared/ui/PageHeader';
import { Card, CardHeader } from '@/shared/ui/Card';
import { StatCard } from '@/shared/ui/StatCard';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { EmptyState } from '@/shared/ui/Feedback';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { SearchInput, Select } from '@/shared/forms/Fields';
import { DateRangeNavigator } from '@/shared/forms/DateNavigator';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, PAGE_SIZE, toOptions } from '@/shared/utils/enums';
import { formatClock, formatDate, formatDuration, formatTime, minutesOfDay, todayISO } from '@/shared/utils/format';
import { attendanceTimeOf, employeeCode, employeeIdOf, employeeName } from '@/shared/utils/entity';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { fetchAllPages } from '@/shared/api/apiUtils';
import { ExportButtons } from '@/shared/export/ExportButtons';
import { attendanceApi } from '../api/attendanceApi';
import { normalizeAttendance } from '../utils/normalizeAttendance';
import { missedReport, recordsReport } from '../utils/reports';
import { useAttendanceRecords, useCancelAttendance, useValidRecordsInRange } from '../hooks/useAttendance';
import { AttendanceDetailDrawer } from '../components/AttendanceDetailDrawer';
import { ManualAttendanceModal } from '../components/ManualAttendanceModal';
import { EditAttendanceTimeModal } from '../components/EditAttendanceTimeModal';
import { MISSED_PUNCH } from '../constants/manualAttendance';
import { findMissedCheckouts, readCutoff, recordDay, saveCutoff, shiftDay, suggestedCheckout } from '../utils/missedCheckout';
import {
  employeeColumn,
  faceMatchColumn,
  locationColumn,
  orgColumn,
  sourceColumn,
  statusColumn,
  timeColumn,
  typeColumn,
} from '../components/attendanceColumns';

const MISSED = 'MISSED_CHECKOUT';
const DEFAULT_SORT = { by: 'attendanceTime', direction: 'DESC' };

const initialFilters = () => ({
  companyId: '',
  departmentId: '',
  fromDate: todayISO(),
  toDate: todayISO(),
  attendanceType: '',
  attendanceSource: '',
});

/** Current time, ticking every minute — so today's missed check-outs appear when the cutoff passes */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** "23:00" → "11:00 PM" */
const cutoffLabel = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return formatClock(h * 60 + m);
};

export default function AttendanceRecordsPage() {
  const { user } = useAuth();
  const now = useNow();
  // Filters are kept when you leave the page and come back — only "Reset" clears them
  const [recordStatus, setRecordStatus] = usePersistentState('attendance.status', 'ALL');
  const [filters, setFilters] = usePersistentState('attendance.filters', initialFilters);
  const [keyword, setKeyword] = usePersistentState('attendance.keyword', '');
  const [page, setPage] = usePersistentState('attendance.page', 0);
  const [size, setSize] = usePersistentState('attendance.size', PAGE_SIZE);
  const [sort, setSort] = usePersistentState('attendance.sort', DEFAULT_SORT);
  const [cutoff, setCutoffState] = useState(readCutoff);
  // Open record lives in the URL (?record=ID) so a record can be linked/shared — loaded via GET /records/{id}
  const [searchParams, setSearchParams] = useSearchParams();
  const recordParam = searchParams.get('record');
  const [selectedRow, setSelectedRow] = useState(null);
  const selected = recordParam
    ? selectedRow && String(selectedRow.id) === recordParam
      ? selectedRow
      : { id: recordParam }
    : null;
  const setSelected = (row) => {
    setSelectedRow(row);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (row) next.set('record', String(row.id));
        else next.delete('record');
        return next;
      },
      { replace: true },
    );
  };
  const [cancelTarget, setCancelTarget] = useState(null);
  const [manual, setManual] = useState(null); // null | { employee?, defaults?, title? }
  const [editTarget, setEditTarget] = useState(null); // null | { record, defaults? }

  const isMissed = recordStatus === MISSED;
  const debouncedKeyword = useDebounce(keyword.trim());
  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(filters.companyId);
  const cancelMutation = useCancelAttendance();

  const params = useMemo(
    () => ({
      ...filters,
      keyword: debouncedKeyword,
      recordStatus: isMissed ? 'ALL' : recordStatus,
      page,
      size,
      sortBy: sort.by,
      sortDirection: sort.direction,
    }),
    [filters, debouncedKeyword, recordStatus, isMissed, page, size, sort],
  );

  const records = useAttendanceRecords(params, { enabled: !isMissed });

  // Missed check-outs: every counted punch in the range, grouped per employee per day (type/source filters don't apply).
  // Loaded one day past the range so a check-out made the next morning can be found and moved back.
  const today = todayISO();
  const missedToDate = filters.toDate || today;
  const fetchToDate = missedToDate < today ? shiftDay(missedToDate, 1) : missedToDate;
  const validInRange = useValidRecordsInRange({
    fromDate: filters.fromDate,
    toDate: fetchToDate,
    companyId: filters.companyId,
    departmentId: filters.departmentId,
    keyword: debouncedKeyword,
  });
  const missedRows = useMemo(
    () => findMissedCheckouts(validInRange.data ?? [], { cutoff, now, toDate: missedToDate }),
    [validInRange.data, cutoff, now, missedToDate],
  );
  const missedPage = useMemo(() => {
    const totalPages = Math.ceil(missedRows.length / size);
    const safePage = Math.min(page, Math.max(0, totalPages - 1));
    return {
      items: missedRows.slice(safePage * size, (safePage + 1) * size),
      page: safePage,
      totalPages,
      total: missedRows.length,
      size,
    };
  }, [missedRows, page, size]);

  // Snapshot numbers for the selected range (valid + edited punches; the extra next-morning day is left out)
  const snapshot = useMemo(() => {
    if (!validInRange.data) return null;
    const inRange = validInRange.data.filter((r) => {
      const d = recordDay(r);
      return d && d >= filters.fromDate && d <= missedToDate;
    });
    const ins = inRange.filter((r) => r.attendanceType === 'CHECK_IN').length;
    return {
      punches: inRange.length,
      people: new Set(inRange.map((r) => employeeIdOf(r))).size,
      ins,
      outs: inRange.length - ins,
      manual: inRange.filter((r) => r.attendanceSource === 'HR_MANUAL').length,
      edited: inRange.filter((r) => r.recordStatus === 'EDITED').length,
    };
  }, [validInRange.data, filters.fromDate, missedToDate]);

  const statusTabs = [
    { value: 'ALL', label: 'All records' },
    { value: 'VALID', label: 'Valid' },
    { value: 'EDITED', label: 'Edited' },
    { value: 'CANCELLED', label: 'Cancelled' },
    { value: MISSED, label: 'Missed check-out', count: validInRange.data ? missedRows.length : undefined },
  ];

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value, ...(key === 'companyId' ? { departmentId: '' } : {}) }));
    setPage(0);
  };

  const setCutoff = (value) => {
    if (!/^\d{2}:\d{2}$/.test(value)) return;
    setCutoffState(value);
    saveCutoff(value);
    setPage(0);
  };

  const resetFilters = () => {
    setFilters(initialFilters());
    setKeyword('');
    setRecordStatus('ALL');
    setSort(DEFAULT_SORT);
    setPage(0);
  };

  const canCancel = can(user, 'cancelAttendance');
  const canManual = can(user, 'manualAttendance');
  const canEdit = can(user, 'editAttendance');

  // Next-morning check-out → move it back to the missed day (PATCH /records/{id}/time)
  const moveCheckout = (row) =>
    setEditTarget({
      record: row.nextDayCheckout,
      defaults: {
        attendanceTime: suggestedCheckout(row),
        reason: 'Forgot to check out, punched next morning',
        note: `${employeeName(row) || 'This employee'} checked in on ${formatDate(row.day, 'EEE, dd MMM')} but punched out the next morning at ${formatTime(attendanceTimeOf(row.nextDayCheckout))}. Set the real check-out time on ${formatDate(row.day, 'EEE, dd MMM')} to close that day.`,
      },
    });

  const openCheckout = (row) =>
    setManual({
      title: 'Add missed check-out',
      employee: { id: employeeIdOf(row), fullName: employeeName(row), employeeCode: employeeCode(row) },
      defaults: {
        attendanceType: 'CHECK_OUT',
        attendanceTime: suggestedCheckout(row),
        reason: MISSED_PUNCH.CHECK_OUT,
        reportedWorkLocation: row.reportedWorkLocation ?? '',
      },
    });

  const recordColumns = [
    employeeColumn,
    timeColumn,
    typeColumn,
    sourceColumn,
    faceMatchColumn,
    orgColumn,
    locationColumn,
    statusColumn,
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label="View record" onClick={(e) => { e.stopPropagation(); setSelected(r); }}>
            <Eye className="size-4" />
          </Button>
          {canEdit && r.recordStatus !== 'CANCELLED' && (
            <Button
              size="icon"
              variant="ghost"
              aria-label="Edit time"
              title="Edit time"
              onClick={(e) => {
                e.stopPropagation();
                setEditTarget({ record: r });
              }}
            >
              <PencilLine className="size-4" />
            </Button>
          )}
          {canCancel && r.recordStatus !== 'CANCELLED' && (
            <Button
              size="icon"
              variant="ghost"
              className="hover:bg-red-500/10 hover:text-red-600"
              aria-label="Cancel record"
              onClick={(e) => {
                e.stopPropagation();
                setCancelTarget(r);
              }}
            >
              <XCircle className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const missedColumns = [
    employeeColumn,
    {
      key: 'day',
      header: 'Day',
      className: 'whitespace-nowrap',
      cell: (r) => (
        <div className="tabular leading-tight">
          <p className="font-medium">{formatDate(r.day, 'EEE, dd MMM')}</p>
          <p className="text-xs text-ink-faint">{formatDate(r.day, 'yyyy')}</p>
        </div>
      ),
    },
    {
      key: 'lastIn',
      header: 'Last check-in',
      className: 'whitespace-nowrap',
      cell: (r) => (
        <div className="tabular leading-tight">
          <p className="font-medium">{formatTime(r.lastIn)}</p>
          <p className="text-xs text-ink-faint">
            {r.checkIns > 1 ? `First in ${formatTime(r.firstIn)} · ${r.punches} punches` : 'Only punch of the day'}
          </p>
        </div>
      ),
    },
    {
      key: 'open',
      header: 'Check-out',
      className: 'whitespace-nowrap',
      cell: (r) => (
        <div className="leading-tight">
          {r.nextDayCheckout ? (
            <Badge tone="warning" dot>
              Next morning {formatTime(attendanceTimeOf(r.nextDayCheckout))}
            </Badge>
          ) : (
            <Badge tone="danger" dot>
              Missing
            </Badge>
          )}
          <p className="tabular mt-1 text-xs text-ink-faint">Open {formatDuration(r.openSeconds)}</p>
        </div>
      ),
    },
    orgColumn,
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (r) => {
        const id = employeeIdOf(r);
        return (
          <div className="flex items-center justify-end gap-1">
            {id && (
              <Link
                to={`/employees/${id}/day?date=${r.day}`}
                aria-label="Open day details"
                title="Day details"
                onClick={(e) => e.stopPropagation()}
                className="grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:ring-4 focus-visible:ring-zinc-400/30 focus-visible:outline-none"
              >
                <CalendarDays className="size-4" />
              </Link>
            )}
            <Button size="icon" variant="ghost" aria-label="View last check-in" title="View last check-in" onClick={(e) => { e.stopPropagation(); setSelected(r); }}>
              <Eye className="size-4" />
            </Button>
            {r.nextDayCheckout && canEdit ? (
              <Button
                size="sm"
                icon={Undo2}
                className="ml-1 whitespace-nowrap"
                title="Move the next-morning check-out back to this day"
                onClick={(e) => {
                  e.stopPropagation();
                  moveCheckout(r);
                }}
              >
                Move check-out
              </Button>
            ) : canManual && (
              <Button
                size="sm"
                variant="secondary"
                icon={LogOut}
                className="ml-1 whitespace-nowrap"
                onClick={(e) => {
                  e.stopPropagation();
                  openCheckout(r);
                }}
              >
                Add check-out
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const confirmCancel = (reason) =>
    cancelMutation.mutate(
      { id: cancelTarget.id, reason },
      {
        onSuccess: () => {
          setCancelTarget(null);
          setSelected(null);
        },
      },
    );

  // Export: the whole filtered list (every page), or the missed check-out rows
  const exportFilters = () => ({
    ...filters,
    keyword: debouncedKeyword,
    companyName: companies.options?.find((o) => String(o.value) === String(filters.companyId))?.label,
    departmentName: departments.options?.find((o) => String(o.value) === String(filters.departmentId))?.label,
  });
  const buildReport = async () => {
    if (isMissed) return missedReport(missedRows, exportFilters(), cutoffLabel(cutoff));
    const { page: _page, ...all } = params;
    const items = await fetchAllPages((p) => attendanceApi.records({ ...all, ...p }));
    const label = statusTabs.find((t) => t.value === recordStatus)?.label ?? 'All records';
    return recordsReport(items.map(normalizeAttendance), exportFilters(), label);
  };

  const active = isMissed ? validInRange : records;
  const tableData = isMissed ? missedPage : records.data;
  const rangeIncludesToday = filters.fromDate <= today && (!filters.toDate || filters.toDate >= today);
  const todayPending = rangeIncludesToday && minutesOfDay(now) < Number(cutoff.slice(0, 2)) * 60 + Number(cutoff.slice(3));

  return (
    <>
      <PageHeader
        title="Attendance Records"
        badge={rangeIncludesToday ? 'Live · Today' : undefined}
        description="Check-ins and check-outs from every company and device — fix missed punches, edit times and export reports."
        actions={
          <>
            <ExportButtons getReport={buildReport} disabled={!(isMissed ? missedRows.length : records.data?.total ?? records.data?.items?.length)} size="md" />
            <Button variant="secondary" icon={RotateCw} onClick={() => active.refetch()} loading={active.isFetching && !active.isLoading}>
              Refresh
            </Button>
            {canManual && (
              <Button icon={ClipboardPen} onClick={() => setManual({})}>
                Manual entry
              </Button>
            )}
          </>
        }
      />

      {/* Snapshot */}
      <SectionHeading
        icon={Activity}
        title={rangeIncludesToday && filters.fromDate === today ? "Today's attendance snapshot" : 'Attendance snapshot'}
        aside={filters.fromDate === missedToDate ? formatDate(filters.fromDate, 'EEE, dd MMM yyyy') : `${formatDate(filters.fromDate, 'dd MMM')} – ${formatDate(missedToDate, 'dd MMM yyyy')}`}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        <StatCard icon={Fingerprint} tone="brand" tag={rangeIncludesToday ? 'Live' : undefined} label="Punches" value={snapshot?.punches ?? '—'} hint="Valid and edited records" loading={!snapshot && validInRange.isLoading} />
        <StatCard icon={Users} tone="info" label="Employees" value={snapshot?.people ?? '—'} hint="With at least one punch" loading={!snapshot && validInRange.isLoading} delay={0.03} />
        <StatCard icon={LogIn} tone="success" label="Check-ins" value={snapshot?.ins ?? '—'} hint="Start of a work session" loading={!snapshot && validInRange.isLoading} delay={0.06} />
        <StatCard icon={LogOut} tone="warning" label="Check-outs" value={snapshot?.outs ?? '—'} hint="Breaks and end of day" loading={!snapshot && validInRange.isLoading} delay={0.09} />
        <StatCard
          icon={ClipboardPen}
          tone="violet"
          label="Manual & edited"
          value={snapshot ? snapshot.manual + snapshot.edited : '—'}
          hint={snapshot ? `${snapshot.manual} added · ${snapshot.edited} edited by HR` : 'Added or corrected by HR'}
          loading={!snapshot && validInRange.isLoading}
          delay={0.12}
        />
        <StatCard
          icon={AlertTriangle}
          tone="danger"
          tag="Review"
          label="Missed check-outs"
          value={validInRange.data ? missedRows.length : '—'}
          hint={todayPending ? `Today counts after ${cutoffLabel(cutoff)}` : 'Day ended on a check-in'}
          loading={!validInRange.data && validInRange.isLoading}
          delay={0.15}
          onClick={() => {
            setRecordStatus(MISSED);
            setPage(0);
          }}
        />
      </div>

      <Tabs
        tabs={statusTabs}
        value={recordStatus}
        onChange={(v) => {
          setRecordStatus(v);
          setPage(0);
        }}
        className="mb-4 w-fit max-w-full"
      />

      {/* Filters */}
      <Card className="mb-6 p-4">
        <DateRangeNavigator
          from={filters.fromDate}
          to={filters.toDate}
          onChange={({ from, to }) => {
            setFilters((f) => ({ ...f, fromDate: from, toDate: to }));
            setPage(0);
          }}
          className="mb-3 border-b border-line pb-3"
        />
        <div className="flex flex-wrap items-center gap-3 [&>*]:w-full sm:[&>*]:w-auto">
          <SearchInput
            value={keyword}
            onChange={(v) => {
              setKeyword(v);
              setPage(0);
            }}
            placeholder="Search employee name or code…"
            className="sm:min-w-64 sm:flex-1"
          />
          <Select aria-label="Company" placeholder="All companies" options={companies.options} value={filters.companyId} onChange={(e) => setFilter('companyId', e.target.value)} wrapperClassName="sm:w-52" />
          <Select aria-label="Department" placeholder="All departments" options={departments.options} value={filters.departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} wrapperClassName="sm:w-48" />
          {isMissed ? (
            <label className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink-muted focus-within:border-brand-500 sm:w-60">
              <Clock4 className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
              <span className="whitespace-nowrap">Missing after</span>
              <input
                type="time"
                value={cutoff}
                onChange={(e) => setCutoff(e.target.value)}
                className="tabular min-w-0 flex-1 bg-transparent text-right font-medium text-ink outline-none"
                aria-label="Count as missed check-out after"
              />
            </label>
          ) : (
            <>
              <Select aria-label="Type" placeholder="All types" options={toOptions(ATTENDANCE_TYPE)} value={filters.attendanceType} onChange={(e) => setFilter('attendanceType', e.target.value)} wrapperClassName="sm:w-36" />
              <Select aria-label="Source" placeholder="All sources" options={toOptions(ATTENDANCE_SOURCE)} value={filters.attendanceSource} onChange={(e) => setFilter('attendanceSource', e.target.value)} wrapperClassName="sm:w-40" />
            </>
          )}
          <Button variant="secondary" icon={RotateCcw} onClick={resetFilters} className="justify-center">
            Reset
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          icon={isMissed ? LogOut : Table2}
          title={isMissed ? 'Missed check-outs' : 'Attendance register'}
          description={
            isMissed
              ? 'Days that ended on a check-in. Add the check-out, or move a next-morning punch back.'
              : 'Every punch with its face match, location and status.'
          }
          chip={`${(tableData?.total ?? 0).toLocaleString()} ${isMissed ? 'days' : 'records'}`}
        />

        {isMissed && (
          <p className="flex items-start gap-2 border-b border-line bg-surface-2/50 px-5 py-2.5 text-xs text-ink-muted">
            <LogOut className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              Employees whose last punch of the day is a check-in. A day is listed once it passes{' '}
              <span className="font-medium text-ink">{cutoffLabel(cutoff)}</span>
              {todayPending && ' — today will show up after that time'}. If they punched out the next morning, use{' '}
              <span className="font-medium text-ink">Move check-out</span> to put it back on the right day.
            </span>
          </p>
        )}

        <DataTable
          columns={isMissed ? missedColumns : recordColumns}
          rows={tableData?.items ?? []}
          loading={active.isLoading}
          error={active.error}
          onRetry={active.refetch}
          onRowClick={setSelected}
          highlightKey={selected?.id}
          sort={isMissed ? undefined : sort}
          onSortChange={
            isMissed
              ? undefined
              : (s) => {
                  setSort(s);
                  setPage(0);
                }
          }
          empty={
            isMissed ? (
              <EmptyState
                icon={LogOut}
                title="No missed check-outs"
                description={
                  todayPending
                    ? `Everyone checked out on the selected days. Today is checked after ${cutoffLabel(cutoff)}.`
                    : 'Everyone checked out on the selected days.'
                }
              />
            ) : undefined
          }
        />
        <Pagination
          page={tableData?.page ?? page}
          totalPages={tableData?.totalPages}
          total={tableData?.total}
          size={tableData?.size ?? size}
          onChange={setPage}
          onSizeChange={(n) => {
            setSize(n);
            setPage(0);
          }}
          noun={isMissed ? 'days' : 'records'}
        />
      </Card>

      <AttendanceDetailDrawer
        record={selected}
        onClose={() => setSelected(null)}
        canCancel={canCancel}
        onCancelRecord={setCancelTarget}
      />

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={cancelMutation.isPending}
        title="Cancel attendance record?"
        description="The record is kept for auditing but will no longer count towards working hours."
        confirmLabel="Cancel record"
        reasonLabel="Cancellation reason"
        reasonPlaceholder="e.g. Incorrect attendance entry"
      />

      <ManualAttendanceModal
        open={!!manual}
        onClose={() => setManual(null)}
        employee={manual?.employee}
        defaults={manual?.defaults}
        title={manual?.title}
      />

      <EditAttendanceTimeModal
        record={editTarget?.record}
        defaults={editTarget?.defaults}
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
      />
    </>
  );
}
