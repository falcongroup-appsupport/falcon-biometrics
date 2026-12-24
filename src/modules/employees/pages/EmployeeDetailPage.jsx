import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { BadgeCheck, CalendarClock, ClipboardPen, XCircle } from 'lucide-react';
import { Breadcrumbs, PageHeader } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { todayISO } from '@/shared/utils/format';
import { employeeName } from '@/shared/utils/entity';
import { ManualAttendanceModal } from '@/modules/attendance/components/ManualAttendanceModal';
import { EmployeeAttendanceTabs } from '@/modules/attendance/components/EmployeeAttendanceTabs';
import { useAttendanceHistory, useCancelAttendance, useDailySummary } from '@/modules/attendance/hooks/useAttendance';
import { useApprovalDetails, useBiometricStatus, useEmployee } from '../hooks/useEmployees';
import { ApprovalModal, FaceIdModal, ProfileHero } from '../components/EmployeeProfile';
import { ActivityHeatmap } from '../components/ActivityHeatmap';
import { EmployeeAccessModal, useAccessSummary } from '@/modules/access/components/EmployeeAccessModal';
import { VacationModal, useVacationSummary } from '@/modules/access/components/VacationModal';
import { ApproveEmployeeModal, RejectEmployeeDialog, ResetBiometricsDialog } from '../components/EmployeeActionModals';

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <Skeleton className="h-32 rounded-none" />
        <div className="space-y-4 p-6">
          <div className="flex items-end gap-5">
            <Skeleton className="relative z-10 -mt-16 size-24 rounded-2xl ring-4 ring-surface" />
            <div className="flex-1 space-y-2 pb-1">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-4 w-80" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 min-[1800px]:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[74px] rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: employee, isLoading, error, refetch } = useEmployee(id);
  const isReviewed = employee && employee.registrationStatus !== 'PENDING_APPROVAL';
  const approval = useApprovalDetails(id, !!isReviewed);
  const biometrics = useBiometricStatus(id);
  const today = useDailySummary(id, todayISO());
  const history = useAttendanceHistory(id, 0);
  const cancelMutation = useCancelAttendance();
  // Access & vacations only for roles that may see them (HR / Admin) and approved employees
  const canAccess = can(user, 'access');
  const accessId = canAccess && employee?.registrationStatus === 'APPROVED' ? id : null;
  const accessSummary = useAccessSummary(accessId);
  const vacationSummary = useVacationSummary(accessId);

  const [modal, setModal] = useState(null); // 'approve' | 'reject' | 'reset' | 'manual' | 'face' | 'approval' | 'access' | 'vacation'
  const [cancelTarget, setCancelTarget] = useState(null);
  const close = () => setModal(null);

  // Latest capture photo becomes the profile picture
  const latestRecord = useMemo(() => {
    const items = history.data?.items ?? [];
    return items.find((r) => r.imageAvailable === true) ?? items.find((r) => r.imageAvailable === undefined) ?? null;
  }, [history.data]);

  if (error) {
    return (
      <>
        <PageHeader title="Employee" breadcrumbs={[{ label: 'Employees', to: '/employees' }, { label: 'Employee' }]} />
        <ErrorBanner error={error} onRetry={refetch} title="Could not load employee" />
      </>
    );
  }

  if (isLoading) return <PageSkeleton />;

  const pending = employee.registrationStatus === 'PENDING_APPROVAL';
  const approved = employee.registrationStatus === 'APPROVED';
  const canReview = can(user, 'approvals');
  const todayHref = `/employees/${id}/day?date=${todayISO()}`;

  const actions = (
    <>
      {pending && canReview && (
        <>
          <Button variant="secondary" icon={XCircle} onClick={() => setModal('reject')}>
            Reject
          </Button>
          <Button variant="success" icon={BadgeCheck} onClick={() => setModal('approve')}>
            Approve
          </Button>
        </>
      )}
      {approved && (
        <Link
          to={todayHref}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
        >
          <CalendarClock className="size-4" aria-hidden="true" />
          Today’s attendance
        </Link>
      )}
      {approved && can(user, 'manualAttendance') && (
        <Button icon={ClipboardPen} onClick={() => setModal('manual')}>
          Manual entry
        </Button>
      )}
    </>
  );

  return (
    <>
      <Breadcrumbs
        className="mb-4"
        crumbs={[{ label: 'People' }, { label: 'Employees', to: '/employees' }, { label: employeeName(employee) || 'Employee' }]}
      />
      <ProfileHero
        employee={employee}
        latestRecord={latestRecord}
        today={today.data}
        todayLoading={today.isLoading}
        biometrics={biometrics}
        approval={approval}
        actions={actions}
        todayHref={todayHref}
        onOpenFace={() => setModal('face')}
        onOpenApproval={() => setModal('approval')}
        access={accessId ? accessSummary : null}
        vacation={accessId ? vacationSummary : null}
        onOpenAccess={accessId ? () => setModal('access') : undefined}
        onOpenVacation={accessId ? () => setModal('vacation') : undefined}
      />

      {/* Yearly activity and the attendance summary use the full width */}
      <div className="mt-6 space-y-6">
        <ActivityHeatmap employee={employee} />
        <EmployeeAttendanceTabs
          employeeId={id}
          canCancel={can(user, 'cancelAttendance')}
          onCancelRecord={setCancelTarget}
          dayHref={(date) => `/employees/${id}/day?date=${date}`}
          name={employeeName(employee)}
          employee={employee}
        />
      </div>

      <FaceIdModal
        open={modal === 'face'}
        onClose={close}
        biometrics={biometrics}
        canReset={can(user, 'resetBiometrics')}
        onReset={() => setModal('reset')}
      />
      <ApprovalModal
        open={modal === 'approval'}
        onClose={close}
        employee={employee}
        approval={approval}
        canReview={canReview}
        onApprove={() => setModal('approve')}
        onReject={() => setModal('reject')}
      />
      {accessId && (
        <>
          <EmployeeAccessModal open={modal === 'access'} onClose={close} employee={employee} canWrite={can(user, 'accessWrite')} />
          <VacationModal open={modal === 'vacation'} onClose={close} employee={employee} canWrite={can(user, 'accessWrite')} />
        </>
      )}
      <ApproveEmployeeModal employee={modal === 'approve' ? employee : null} onClose={close} />
      <RejectEmployeeDialog employee={modal === 'reject' ? employee : null} onClose={close} />
      <ResetBiometricsDialog employee={modal === 'reset' ? employee : null} onClose={close} />
      <ManualAttendanceModal open={modal === 'manual'} onClose={close} employee={employee} />
      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        loading={cancelMutation.isPending}
        title="Cancel attendance record?"
        description="The record is kept for auditing but will no longer count towards working hours."
        confirmLabel="Cancel record"
        reasonLabel="Cancellation reason"
        reasonPlaceholder="e.g. Incorrect attendance entry"
        onConfirm={(reason) => cancelMutation.mutate({ id: cancelTarget.id, reason }, { onSuccess: () => setCancelTarget(null) })}
      />
    </>
  );
}
