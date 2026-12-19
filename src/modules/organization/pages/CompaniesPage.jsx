import { useEffect, useMemo, useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useSearchParams } from 'react-router';
import { Building2, CheckCircle2, CircleOff, Pencil, Plus, Power, RotateCcw } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { EmptyState } from '@/shared/ui/Feedback';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { SearchInput } from '@/shared/forms/Fields';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { paginate } from '@/shared/api/apiUtils';
import { PAGE_SIZE } from '@/shared/utils/enums';
import { formatDate } from '@/shared/utils/format';
import { companyNameOf, isActive } from '@/shared/utils/entity';
import { useCompanies, useCompanyStatus } from '../hooks/useOrganization';
import { CompanyFormModal } from '../components/OrgFormModals';

const TABS = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function CompaniesPage() {
  const { user } = useAuth();
  const canWrite = can(user, 'organizationWrite');
  const [tab, setTab] = usePersistentState('companies.tab', 'ALL');
  const [keyword, setKeyword] = usePersistentState('companies.keyword', '');
  const [page, setPage] = usePersistentState('companies.page', 0);
  const [editing, setEditing] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);

  const debounced = useDebounce(keyword.trim());
  const { data = [], isLoading, error, refetch } = useCompanies({ keyword: debounced });
  const statusMutation = useCompanyStatus();

  const counts = useMemo(() => {
    const active = data.filter(isActive).length;
    return { ALL: data.length, ACTIVE: active, INACTIVE: data.length - active };
  }, [data]);

  const filtered = useMemo(
    () => data.filter((c) => tab === 'ALL' || (tab === 'ACTIVE' ? isActive(c) : !isActive(c))),
    [data, tab],
  );
  const paged = paginate(filtered, page, PAGE_SIZE);

  const columns = [
    {
      key: 'name',
      header: 'Company',
      cell: (c) => (
        <div className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-ink-muted">
            <Building2 className="size-4" aria-hidden="true" />
          </span>
          <span className="font-medium">{companyNameOf(c)}</span>
        </div>
      ),
    },
    { key: 'companyCode', header: 'Code', cell: (c) => <span className="font-mono text-xs">{c.companyCode}</span> },
    { key: 'status', header: 'Status', cell: (c) => <Badge tone={isActive(c) ? 'success' : 'neutral'} dot>{isActive(c) ? 'Active' : 'Inactive'}</Badge> },
    { key: 'createdAt', header: 'Created', cell: (c) => <span className="tabular text-ink-muted">{formatDate(c.createdAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label="Edit company" disabled={!canWrite} onClick={() => setEditing(c)}>
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={isActive(c) ? 'Deactivate company' : 'Activate company'}
            disabled={!canWrite}
            className={isActive(c) ? 'hover:bg-red-500/10 hover:text-red-600' : 'hover:bg-emerald-500/10 hover:text-emerald-600'}
            onClick={() => setToggleTarget(c)}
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
    if (canWrite) setEditing({});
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
        title="Companies"
        description="Falcon Group companies that employees are assigned to."
        actions={
          <Button icon={Plus} disabled={!canWrite} onClick={() => setEditing({})}>
            New company
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={Building2} tone="brand" label="Companies" value={isLoading ? '—' : counts.ALL} hint="All Falcon Group companies" loading={isLoading} />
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

      <Card>
        <CardHeader
          icon={Building2}
          title="Company register"
          description="Falcon Group companies that employees are assigned to."
          chip={`${paged.total} companies`}
          actions={
            <>
              <SearchInput
                value={keyword}
                onChange={(v) => {
                  setKeyword(v);
                  setPage(0);
                }}
                placeholder="Search companies"
                className="w-full sm:w-72"
              />
              <Button
                variant="secondary"
                icon={RotateCcw}
                disabled={!(tab !== 'ALL' || keyword)}
                title="Clear all filters"
                onClick={() => {
                  setTab('ALL');
                  setKeyword('');
                  setPage(0);
                }}
              >
                Reset
              </Button>
            </>
          }
        />
        <DataTable
          columns={columns}
          rows={paged.items}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          empty={<EmptyState icon={Building2} title="No companies" description="Create a company to start assigning employees." />}
        />
        <Pagination page={paged.page} totalPages={paged.totalPages} total={paged.total} size={PAGE_SIZE} onChange={setPage} />
      </Card>

      <CompanyFormModal company={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        loading={statusMutation.isPending}
        variant={deactivating ? 'danger' : 'success'}
        title={`${deactivating ? 'Deactivate' : 'Activate'} ${companyNameOf(toggleTarget ?? {})}?`}
        description={
          deactivating
            ? 'Inactive companies are hidden from active lists and new assignments.'
            : 'The company will be available for assignments again.'
        }
        confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
        onConfirm={() =>
          statusMutation.mutate({ id: toggleTarget.id, active: !deactivating }, { onSuccess: () => setToggleTarget(null) })
        }
      />
    </>
  );
}
