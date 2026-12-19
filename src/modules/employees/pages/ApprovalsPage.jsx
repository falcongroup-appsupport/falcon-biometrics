import { useState } from 'react';
import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { BadgeCheck, ClipboardCheck, ExternalLink, RotateCw, XCircle } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card, CardHeader } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { PersonCell } from '@/shared/ui/Avatar';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { Pagination } from '@/shared/tables/DataTable';
import { paginate } from '@/shared/api/apiUtils';
import { PAGE_SIZE } from '@/shared/utils/enums';
import { formatDateTime } from '@/shared/utils/format';
import { employeeCode, employeeName } from '@/shared/utils/entity';
import { usePendingEmployees } from '../hooks/useEmployees';
import { ApproveEmployeeModal, RejectEmployeeDialog } from '../components/EmployeeActionModals';

export default function ApprovalsPage() {
  const { data = [], isLoading, isFetching, error, refetch } = usePendingEmployees();
  const [page, setPage] = usePersistentState('approvals.page', 0);
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const paged = paginate(data, Math.min(page, Math.max(0, Math.ceil(data.length / PAGE_SIZE) - 1)), PAGE_SIZE);

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Approvals"
        badge={isLoading ? undefined : `${data.length} pending`}
        description="Employees who registered from the mobile app and need HR verification before attendance is enabled."
        actions={
          <Button variant="secondary" icon={RotateCw} onClick={() => refetch()} loading={isFetching && !isLoading}>
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorBanner error={error} onRetry={refetch} />
      ) : (
        <Card>
          <CardHeader
            icon={ClipboardCheck}
            title="Waiting for review"
            description="Check the details and Face ID poses, then approve to enable attendance."
            chip={isLoading ? undefined : `${data.length} pending`}
          />
          <ul className="divide-y divide-line">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="p-5">
                  <Skeleton className="h-10 w-full" />
                </li>
              ))
            ) : paged.items.length === 0 ? (
              <li>
                <EmptyState icon={ClipboardCheck} title="All caught up" description="There are no employees waiting for approval." />
              </li>
            ) : (
              paged.items.map((e, i) => (
                <motion.li
                  key={e.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex flex-wrap items-center gap-4 px-5 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <PersonCell name={employeeName(e)} sub={employeeCode(e) || e.registrationId} />
                  </div>
                  <div className="hidden text-right text-xs text-ink-muted md:block">
                    <p>Registered</p>
                    <p className="tabular text-ink">{formatDateTime(e.createdAt ?? e.registeredAt)}</p>
                  </div>
                  <Badge tone="warning" dot>
                    Pending
                  </Badge>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/employees/${e.id}`}
                      className="rounded-lg p-2 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
                      aria-label={`Open ${employeeName(e)}`}
                    >
                      <ExternalLink className="size-4" />
                    </Link>
                    <Button size="sm" variant="secondary" icon={XCircle} onClick={() => setRejectTarget(e)}>
                      Reject
                    </Button>
                    <Button size="sm" variant="success" icon={BadgeCheck} onClick={() => setApproveTarget(e)}>
                      Review & approve
                    </Button>
                  </div>
                </motion.li>
              ))
            )}
          </ul>
          <Pagination page={paged.page} totalPages={paged.totalPages} total={paged.total} size={PAGE_SIZE} onChange={setPage} />
        </Card>
      )}

      <ApproveEmployeeModal employee={approveTarget} onClose={() => setApproveTarget(null)} />
      <RejectEmployeeDialog employee={rejectTarget} onClose={() => setRejectTarget(null)} />
    </>
  );
}
