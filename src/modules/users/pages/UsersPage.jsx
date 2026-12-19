import { useEffect, useMemo, useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Plus, RotateCcw, ShieldCheck, UserCog, UserRound, Users } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { StatCard } from '@/shared/ui/StatCard';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Tabs } from '@/shared/ui/Tabs';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { PersonCell } from '@/shared/ui/Avatar';
import { EmptyState } from '@/shared/ui/Feedback';
import { DataTable, Pagination } from '@/shared/tables/DataTable';
import { SearchInput } from '@/shared/forms/Fields';
import { fetchAllPages, paginate } from '@/shared/api/apiUtils';
import { PAGE_SIZE, USER_ROLES } from '@/shared/utils/enums';
import { formatDate, humanize } from '@/shared/utils/format';
import { usersApi } from '../api/usersApi';
import { CreateUserModal } from '../components/CreateUserModal';

const ROLE_TONE = { ADMIN: 'brand', HR: 'info', EMPLOYEE: 'neutral' };

export default function UsersPage() {
  const [role, setRole] = usePersistentState('users.role', 'ALL');
  const [keyword, setKeyword] = usePersistentState('users.keyword', '');
  const [page, setPage] = usePersistentState('users.page', 0);
  const [creating, setCreating] = useState(false);

  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: ['users'], queryFn: () => fetchAllPages(usersApi.list) });

  const counts = useMemo(
    () => Object.fromEntries([['ALL', data.length], ...USER_ROLES.map((r) => [r, data.filter((u) => u.role === r).length])]),
    [data],
  );

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return data.filter(
      (u) => (role === 'ALL' || u.role === role) && (!q || `${u.fullName} ${u.username}`.toLowerCase().includes(q)),
    );
  }, [data, role, keyword]);
  const paged = paginate(filtered, page, PAGE_SIZE);

  const columns = [
    { key: 'user', header: 'User', cell: (u) => <PersonCell name={u.fullName} sub={`@${u.username}`} /> },
    { key: 'role', header: 'Role', cell: (u) => <Badge tone={ROLE_TONE[u.role] ?? 'neutral'}>{humanize(u.role)}</Badge> },
    { key: 'employeeId', header: 'Linked employee', cell: (u) => (u.employeeId ? <span className="font-mono text-xs">#{u.employeeId}</span> : <span className="text-ink-faint">—</span>) },
    {
      key: 'enabled',
      header: 'Status',
      cell: (u) => {
        const enabled = u.enabled ?? u.active ?? true;
        return <Badge tone={enabled ? 'success' : 'neutral'} dot>{enabled ? 'Active' : 'Disabled'}</Badge>;
      },
    },
    { key: 'createdAt', header: 'Created', cell: (u) => <span className="tabular text-ink-muted">{formatDate(u.createdAt)}</span> },
  ];

  // Quick Add (?new=1) opens the create form
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    if (true) setCreating(true);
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
        eyebrow="Administration"
        title="Users"
        description="Accounts that can sign in to the dashboard and the mobile app."
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            New user
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} tone="brand" label="All users" value={isLoading ? '—' : counts.ALL} hint="Dashboard and app accounts" loading={isLoading} />
        <StatCard icon={ShieldCheck} tone="violet" label="Admins" value={isLoading ? '—' : counts.ADMIN} hint="Full access" loading={isLoading} delay={0.04} />
        <StatCard icon={UserCog} tone="info" label="HR" value={isLoading ? '—' : counts.HR} hint="Attendance and approvals" loading={isLoading} delay={0.08} />
        <StatCard icon={UserRound} tone="success" label="Employees" value={isLoading ? '—' : counts.EMPLOYEE} hint="Mobile app check-in" loading={isLoading} delay={0.12} />
      </div>

      <Tabs
        tabs={['ALL', ...USER_ROLES].map((r) => ({ value: r, label: r === 'ALL' ? 'All' : humanize(r), count: isLoading ? undefined : counts[r] }))}
        value={role}
        onChange={(v) => {
          setRole(v);
          setPage(0);
        }}
        className="mb-4 w-fit max-w-full"
      />

      <Card>
        <CardHeader
          icon={ShieldCheck}
          title="User accounts"
          description="Who can sign in, and with which role."
          chip={`${paged.total} users`}
          actions={
            <>
              <SearchInput
                value={keyword}
                onChange={(v) => {
                  setKeyword(v);
                  setPage(0);
                }}
                placeholder="Search name or username"
                className="w-full sm:w-72"
              />
              <Button
                variant="secondary"
                icon={RotateCcw}
                disabled={!(role !== 'ALL' || keyword)}
                title="Clear all filters"
                onClick={() => {
                  setRole('ALL');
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
          empty={<EmptyState icon={ShieldCheck} title="No users" description="Create HR or employee accounts." />}
        />
        <Pagination page={paged.page} totalPages={paged.totalPages} total={paged.total} size={PAGE_SIZE} onChange={setPage} />
      </Card>

      <CreateUserModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
