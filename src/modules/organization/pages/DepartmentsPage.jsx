import { useEffect, useMemo, useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useSearchParams } from 'react-router';
import { CheckCircle2, CircleOff, Network, Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { EmptyState } from '@/shared/ui/Feedback';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { SearchInput, Select } from '@/shared/forms/Fields';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { paginate } from '@/shared/api/apiUtils';
import { PAGE_SIZE } from '@/shared/utils/enums';
import { formatDate } from '@/shared/utils/format';
import { companyIdOf, companyNameOf, departmentNameOf, isActive } from '@/shared/utils/entity';
import { useCompanyOptions, useDepartmentStatus, useDepartments } from '../hooks/useOrganization';
import { DepartmentFormModal } from '../components/OrgFormModals';

const TABS = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function DepartmentsPage() {
  const { user } = useAuth();
  const canWrite = can(user, 'organizationWrite');
  const [tab, setTab] = usePersistentState('departments.tab', 'ALL');
  const [keyword, setKeyword] = usePersistentState('departments.keyword', '');
  const [companyId, setCompanyId] = usePersistentState('departments.companyId', '');
  const [page, setPage] = usePersistentState('departments.page', 0);
  const [editing, setEditing] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);

  const debounced = useDebounce(keyword.trim());
  const companies = useCompanyOptions();
  const companyLabel = useMemo(() => Object.fromEntries(companies.options.map((o) => [o.value, o.label])), [companies.options]);
  const { data = [], isLoading, error, refetch } = useDepartments({ companyId: companyId || undefined, keyword: debounced });
  const statusMutation = useDepartmentStatus();

  // Search endpoint ignores company — narrow client-side when both are set
  const scoped = useMemo(
    () => (companyId && debounced ? data.filter((d) => String(companyIdOf(d)) === companyId) : data),
    [data, companyId, debounced],
  );
  const counts = useMemo(() => {
    const active = scoped.filter(isActive).length;
    return { ALL: scoped.length, ACTIVE: active, INACTIVE: scoped.length - active };
  }, [scoped]);
  const filtered = scoped.filter((d) => tab === 'ALL' || (tab === 'ACTIVE' ? isActive(d) : !isActive(d)));
  const paged = paginate(filtered, page, PAGE_SIZE);

  const columns = [
    {
      key: 'name',
      header: 'Department',
      cell: (d) => (
        <div className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-ink-muted">
            <Network className="size-4" aria-hidden="true" />
          </span>
          <span className="font-medium">{departmentNameOf(d)}</span>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      cell: (d) => companyNameOf(d) || companyLabel[String(companyIdOf(d))] || '—',
    },
    { key: 'status', header: 'Status', cell: (d) => <Badge tone={isActive(d) ? 'success' : 'neutral'} dot>{isActive(d) ? 'Active' : 'Inactive'}</Badge> },
    { key: 'createdAt', header: 'Created', cell: (d) => <span className="tabular text-ink-muted">{formatDate(d.createdAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (d) => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label="Edit department" disabled={!canWrite} onClick={() => setEditing(d)}>
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={isActive(d) ? 'Deactivate department' : 'Activate department'}
            disabled={!canWrite}
            className={isActive(d) ? 'hover:bg-red-500/10 hover:text-red-600' : 'hover:bg-emerald-500/10 hover:text-emerald-600'}
            onClick={() => setToggleTarget(d)}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const deactivating = toggleTarget && isActive(toggleTarget);

  // Quick Add (?new=1) opens the create form
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    if (canWrite) setEditing({ presetCompanyId: companyId });
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('new');
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="Departments"
        description="Departments within each company."
        actions={
          <Button icon={Plus} disabled={!canWrite} onClick={() => setEditing({ presetCompanyId: companyId })}>
            New department
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Network} tone="brand" label="Departments" value={isLoading ? '—' : counts.ALL} hint={companyId ? 'In the selected company' : 'Across all companies'} loading={isLoading} />
        <StatCard icon={CheckCircle2} tone="success" label="Active" value={isLoading ? '—' : counts.ACTIVE} hint="Available for new employees" loading={isLoading} delay={0.04} />
        <StatCard icon={CircleOff} tone="neutral" label="Inactive" value={isLoading ? '—' : counts.INACTIVE} hint="Hidden from selection lists" loading={isLoading} delay={0.08} />
      </div>

      <Tabs
        tabs={TABS.map((t) => ({ ...t, count: isLoading ? undefined : counts[t.value] }))}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setPage(0);
        }}
        className="mb-4 w-fit max-w-full"
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:max-w-3xl">
          <SearchInput
            value={keyword}
            onChange={(v) => {
              setKeyword(v);
              setPage(0);
            }}
            placeholder="Search departments"
          />
          <Select
            aria-label="Company"
            placeholder="All companies"
            options={companies.options}
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setPage(0);
            }}
          />
          <Button variant="secondary" icon={RotateCcw} onClick={() => {
              setTab('ALL');
              setKeyword('');
              setCompanyId('');
              setPage(0);
            }} disabled={!(tab !== 'ALL' || keyword || companyId)} title="Clear all filters">
            Reset
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader icon={Network} title="Department register" description="Departments within each company." chip={`${paged.total} departments`} />
        <DataTable
          columns={columns}
          rows={paged.items}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          empty={<EmptyState icon={Network} title="No departments" description="Create a department under a company." />}
        />
        <Pagination page={paged.page} totalPages={paged.totalPages} total={paged.total} size={PAGE_SIZE} onChange={setPage} />
      </Card>

      <DepartmentFormModal department={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        loading={statusMutation.isPending}
        variant={deactivating ? 'danger' : 'success'}
        title={`${deactivating ? 'Deactivate' : 'Activate'} ${departmentNameOf(toggleTarget ?? {})}?`}
        description={deactivating ? 'Inactive departments are hidden from new assignments.' : 'The department will be available for assignments again.'}
        confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
        onConfirm={() =>
          statusMutation.mutate({ id: toggleTarget.id, active: !deactivating }, { onSuccess: () => setToggleTarget(null) })
        }
      />
    </>
  );
}
