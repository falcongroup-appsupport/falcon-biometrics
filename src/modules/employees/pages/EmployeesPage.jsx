import { useEffect, useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useNavigate, useSearchParams } from 'react-router';
import { BadgeCheck, ChevronRight, RotateCcw, RotateCw, Users, XCircle } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { EnumBadge } from '@/shared/ui/Badge';
import { PersonCell } from '@/shared/ui/Avatar';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { SearchInput, Select } from '@/shared/forms/Fields';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { REGISTRATION_STATUS } from '@/shared/utils/enums';
import { formatDate } from '@/shared/utils/format';
import { companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { useEmployeeList } from '../hooks/useEmployees';
import { ApproveEmployeeModal, RejectEmployeeDialog } from '../components/EmployeeActionModals';

const STATUS_TABS = [
  { value: 'ALL', label: 'All' },
  ...Object.entries(REGISTRATION_STATUS).map(([value, { label }]) => ({ value, label })),
];

export default function EmployeesPage() {
  const navigate = useNavigate();
  const [status, setStatus] = usePersistentState('employees.status', 'ALL');
  // ?q= comes from the search palette (Ctrl/⌘ + K)
  const [searchParams] = useSearchParams();
  const [keyword, setKeyword] = usePersistentState('employees.keyword', '');
  const [companyId, setCompanyId] = usePersistentState('employees.companyId', '');
  const [departmentId, setDepartmentId] = usePersistentState('employees.departmentId', '');
  const [page, setPage] = usePersistentState('employees.page', 0);
  const q = searchParams.get('q');
  useEffect(() => {
    if (q != null) {
      setKeyword(q);
      setPage(0);
    }
  }, [q, setKeyword, setPage]);
  const resetFilters = () => {
    setStatus('ALL');
    setKeyword('');
    setCompanyId('');
    setDepartmentId('');
    setPage(0);
  };
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const debounced = useDebounce(keyword.trim());
  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(companyId);
  const { data, isLoading, isFetching, error, refetch } = useEmployeeList({
    keyword: debounced,
    status,
    companyId,
    departmentId,
    page,
  });

  const columns = [
    { key: 'employee', header: 'Employee', cell: (e) => <PersonCell name={employeeName(e)} sub={employeeCode(e)} /> },
    { key: 'designation', header: 'Designation', cell: (e) => e.designation || <span className="text-ink-faint">—</span> },
    {
      key: 'org',
      header: 'Company / Department',
      cell: (e) => (
        <div className="max-w-56 leading-tight">
          <p className="truncate">{companyNameOf(e) || '—'}</p>
          <p className="truncate text-xs text-ink-faint">{departmentNameOf(e) || '—'}</p>
        </div>
      ),
    },
    { key: 'registrationStatus', header: 'Status', cell: (e) => <EnumBadge map={REGISTRATION_STATUS} value={e.registrationStatus} /> },
    { key: 'createdAt', header: 'Registered', cell: (e) => <span className="tabular text-ink-muted">{formatDate(e.createdAt ?? e.registeredAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (e) => (
        <div className="flex items-center justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
          {e.registrationStatus === 'PENDING_APPROVAL' && (
            <>
              <Button size="sm" variant="success" icon={BadgeCheck} onClick={() => setApproveTarget(e)}>
                Approve
              </Button>
              <Button size="icon" variant="ghost" className="hover:bg-red-500/10 hover:text-red-600" aria-label="Reject" onClick={() => setRejectTarget(e)}>
                <XCircle className="size-4" />
              </Button>
            </>
          )}
          <ChevronRight className="size-4 text-ink-faint" aria-hidden="true" />
        </div>
      ),
    },
  ];

  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(0);
  };

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Employees"
        description="Registered employees, their assignment and approval status."
        actions={
          <Button variant="secondary" icon={RotateCw} onClick={() => refetch()} loading={isFetching && !isLoading}>
            Refresh
          </Button>
        }
      />

      <Tabs tabs={STATUS_TABS} value={status} onChange={resetPage(setStatus)} className="mb-4 w-fit max-w-full" />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <SearchInput value={keyword} onChange={resetPage(setKeyword)} placeholder="Search name, employee code or registration ID" className="sm:col-span-2 lg:col-span-1" />
          <Select
            aria-label="Company"
            placeholder="All companies"
            options={companies.options}
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setDepartmentId('');
              setPage(0);
            }}
          />
          <Select
            aria-label="Department"
            placeholder="All departments"
            options={departments.options}
            value={departmentId}
            onChange={(e) => resetPage(setDepartmentId)(e.target.value)}
          />
          <Button variant="secondary" icon={RotateCcw} onClick={resetFilters} disabled={!(status !== 'ALL' || keyword || companyId || departmentId)} title="Clear all filters">
            Reset
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader icon={Users} title="Employee directory" description="Click a row to open the profile, Face ID and attendance." chip={`${(data?.total ?? 0).toLocaleString()} employees`} />
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          onRowClick={(e) => navigate(`/employees/${e.id}`)}
        />
        <Pagination page={data?.page ?? page} totalPages={data?.totalPages} total={data?.total} size={data?.size ?? 10} onChange={setPage} />
      </Card>

      <ApproveEmployeeModal employee={approveTarget} onClose={() => setApproveTarget(null)} />
      <RejectEmployeeDialog employee={rejectTarget} onClose={() => setRejectTarget(null)} />
    </>
  );
}
