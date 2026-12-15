import { useState } from 'react';
import { useParams } from 'react-router';
import { BadgeCheck, ClipboardList, ClipboardPen, UserRound, XCircle } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { EnumBadge, Badge } from '@/shared/ui/Badge';
import { Avatar } from '@/shared/ui/Avatar';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { KeyValueGrid, ObjectDetails } from '@/shared/ui/KeyValueGrid';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { REGISTRATION_STATUS } from '@/shared/utils/enums';
import { formatDateTime } from '@/shared/utils/format';
import { companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { ManualAttendanceModal } from '@/modules/attendance/components/ManualAttendanceModal';
import { EmployeeAttendanceTabs } from '@/modules/attendance/components/EmployeeAttendanceTabs';
import { useCancelAttendance } from '@/modules/attendance/hooks/useAttendance';
import { useApprovalDetails, useEmployee } from '../hooks/useEmployees';
import { BiometricStatusCard } from '../components/BiometricStatusCard';
import { ApproveEmployeeModal, RejectEmployeeDialog, ResetBiometricsDialog } from '../components/EmployeeActionModals';

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: employee, isLoading, error, refetch } = useEmployee(id);
  const isReviewed = employee && employee.registrationStatus !== 'PENDING_APPROVAL';
  const approval = useApprovalDetails(id, !!isReviewed);
  const cancelMutation = useCancelAttendance();

  const [modal, setModal] = useState(null); // 'approve' | 'reject' | 'reset' | 'manual'
  const [cancelTarget, setCancelTarget] = useState(null);
  const close = () => setModal(null);

  if (error) {
    return (
      <>
        <PageHeader title="Employee" backTo="/employees" backLabel="Employees" />
        <ErrorBanner error={error} onRetry={refetch} title="Could not load employee" />
      </>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-80" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const pending = employee.registrationStatus === 'PENDING_APPROVAL';
  const approved = employee.registrationStatus === 'APPROVED';

  return (
    <>
      <PageHeader
        backTo="/employees"
        backLabel="Employees"
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar name={employeeName(employee)} className="size-10 text-sm" />
            {employeeName(employee)}
            <EnumBadge map={REGISTRATION_STATUS} value={employee.registrationStatus} />
          </span>
        }
        description={[employeeCode(employee), employee.designation].filter(Boolean).join(' · ')}
        actions={
          <>
            {pending && (
              <>
                <Button variant="secondary" icon={XCircle} onClick={() => setModal('reject')}>
                  Reject
                </Button>
                <Button variant="success" icon={BadgeCheck} onClick={() => setModal('approve')}>
                  Approve
                </Button>
              </>
            )}
            {approved && can(user, 'manualAttendance') && (
              <Button icon={ClipboardPen} onClick={() => setModal('manual')}>
                Manual attendance
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Profile" icon={UserRound} />
          <CardBody>
            <KeyValueGrid
              rows={[
                { label: 'Employee code', value: <span className="font-mono text-xs">{employeeCode(employee) || '—'}</span> },
                { label: 'Employee ID', value: employee.id },
                { label: 'Company', value: companyNameOf(employee) || '—' },
                { label: 'Department', value: departmentNameOf(employee) || '—' },
                { label: 'Designation', value: employee.designation || '—' },
                {
                  label: 'Attendance',
                  value: (
                    <Badge tone={employee.attendanceEnabled ? 'success' : 'neutral'} dot>
                      {employee.attendanceEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  ),
                },
                { label: 'Registered', value: formatDateTime(employee.createdAt ?? employee.registeredAt) },
                {
                  label: 'Registration ID',
                  value: employee.registrationId ? <span className="font-mono text-[11px] break-all">{employee.registrationId}</span> : '—',
                },
              ]}
            />
          </CardBody>
        </Card>

        <BiometricStatusCard employeeId={id} canReset={can(user, 'resetBiometrics')} onReset={() => setModal('reset')} />

        <Card>
          <CardHeader title="Approval details" icon={ClipboardList} />
          <CardBody>
            {pending ? (
              <p className="text-sm text-ink-muted">This employee is waiting for HR approval.</p>
            ) : approval.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : approval.error ? (
              <KeyValueGrid
                columns={1}
                rows={[
                  { label: 'Remarks', value: employee.remarks || '—' },
                  ...(employee.rejectionReason ? [{ label: 'Rejection reason', value: employee.rejectionReason }] : []),
                ]}
              />
            ) : (
              <ObjectDetails data={approval.data} exclude={['id', 'employeeId']} columns={1} />
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-6">
        <EmployeeAttendanceTabs
          employeeId={id}
          canCancel={can(user, 'cancelAttendance')}
          onCancelRecord={setCancelTarget}
          dayHref={(date) => `/employees/${id}/day?date=${date}`}
          name={employeeName(employee)}
        />
      </div>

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
