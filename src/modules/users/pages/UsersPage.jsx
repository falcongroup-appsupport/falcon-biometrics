import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card } from '@/shared/ui/Card';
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
  const [role, setRole] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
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
        <div className="border-b border-line p-4">
          <SearchInput
            value={keyword}
            onChange={(v) => {
              setKeyword(v);
              setPage(0);
            }}
            placeholder="Search name or username"
            className="max-w-sm"
          />
        </div>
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
