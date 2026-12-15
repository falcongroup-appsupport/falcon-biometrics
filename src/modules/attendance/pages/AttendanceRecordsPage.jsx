import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ClipboardPen, Eye, FilterX, RotateCw, XCircle } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { Input, SearchInput, Select } from '@/shared/forms/Fields';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, toOptions } from '@/shared/utils/enums';
import { todayISO } from '@/shared/utils/format';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { useAttendanceRecords, useCancelAttendance } from '../hooks/useAttendance';
import { AttendanceDetailDrawer } from '../components/AttendanceDetailDrawer';
import { ManualAttendanceModal } from '../components/ManualAttendanceModal';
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

const STATUS_TABS = [
  { value: 'ALL', label: 'All records' },
  { value: 'VALID', label: 'Valid' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const initialFilters = () => ({
  companyId: '',
  departmentId: '',
  fromDate: todayISO(),
  toDate: todayISO(),
  attendanceType: '',
  attendanceSource: '',
});

export default function AttendanceRecordsPage() {
  const { user } = useAuth();
  const [recordStatus, setRecordStatus] = useState('ALL');
  const [filters, setFilters] = useState(initialFilters);
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState({ by: 'attendanceTime', direction: 'DESC' });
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
  const [manualOpen, setManualOpen] = useState(false);

  const debouncedKeyword = useDebounce(keyword.trim());
  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(filters.companyId);
  const cancelMutation = useCancelAttendance();

  const params = useMemo(
    () => ({
      ...filters,
      keyword: debouncedKeyword,
      recordStatus,
      page,
      sortBy: sort.by,
      sortDirection: sort.direction,
    }),
    [filters, debouncedKeyword, recordStatus, page, sort],
  );

  const { data, isLoading, isFetching, error, refetch } = useAttendanceRecords(params);

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value, ...(key === 'companyId' ? { departmentId: '' } : {}) }));
    setPage(0);
  };

  const resetFilters = () => {
    setFilters(initialFilters());
    setKeyword('');
    setRecordStatus('ALL');
    setPage(0);
  };

  const canCancel = can(user, 'cancelAttendance');

  const columns = [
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

  return (
    <>
      <PageHeader
        eyebrow="Attendance"
        title="Attendance records"
        description="Biometric and manual check-ins across every company and device."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={() => refetch()} loading={isFetching && !isLoading}>
              Refresh
            </Button>
            {can(user, 'manualAttendance') && (
              <Button icon={ClipboardPen} onClick={() => setManualOpen(true)}>
                Manual entry
              </Button>
            )}
          </>
        }
      />

      <Tabs
        tabs={STATUS_TABS}
        value={recordStatus}
        onChange={(v) => {
          setRecordStatus(v);
          setPage(0);
        }}
        className="mb-4 w-fit max-w-full"
      />

      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput
            value={keyword}
            onChange={(v) => {
              setKeyword(v);
              setPage(0);
            }}
            placeholder="Name or employee code"
            className="sm:col-span-2"
          />
          <Input type="date" aria-label="From date" value={filters.fromDate} max={filters.toDate || undefined} onChange={(e) => setFilter('fromDate', e.target.value)} />
          <Input type="date" aria-label="To date" value={filters.toDate} min={filters.fromDate || undefined} onChange={(e) => setFilter('toDate', e.target.value)} />
          <Select aria-label="Company" placeholder="All companies" options={companies.options} value={filters.companyId} onChange={(e) => setFilter('companyId', e.target.value)} />
          <Select aria-label="Department" placeholder="All departments" options={departments.options} value={filters.departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} />
          <Select aria-label="Type" placeholder="All types" options={toOptions(ATTENDANCE_TYPE)} value={filters.attendanceType} onChange={(e) => setFilter('attendanceType', e.target.value)} />
          <div className="flex gap-2">
            <Select aria-label="Source" placeholder="All sources" options={toOptions(ATTENDANCE_SOURCE)} value={filters.attendanceSource} onChange={(e) => setFilter('attendanceSource', e.target.value)} wrapperClassName="flex-1" />
            <Button size="icon" variant="secondary" aria-label="Reset filters" title="Reset filters" onClick={resetFilters}>
              <FilterX className="size-4" />
            </Button>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          onRowClick={setSelected}
          highlightKey={selected?.id}
          sort={sort}
          onSortChange={(s) => {
            setSort(s);
            setPage(0);
          }}
        />
        <Pagination page={data?.page ?? page} totalPages={data?.totalPages} total={data?.total} size={data?.size ?? 10} onChange={setPage} />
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

      <ManualAttendanceModal open={manualOpen} onClose={() => setManualOpen(false)} />
    </>
  );
}
