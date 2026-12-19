import { UserRound } from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/Feedback';
import { useAuth } from '@/shared/auth/AuthContext';
import { EmployeeAttendanceTabs } from '@/modules/attendance/components/EmployeeAttendanceTabs';

/** EMPLOYEE role: own daily/monthly summary and history (uses employeeId from /api/auth/me) */
export default function MyAttendancePage() {
  const { user } = useAuth();
  const employeeId = user?.employeeId ?? user?.employee?.id;

  return (
    <>
      <PageHeader breadcrumbs={[{ label: 'Attendance' }, { label: 'My Attendance' }]} title={`Hello, ${user?.fullName || user?.username}`} description="Your working hours, breaks and attendance history." />
      {employeeId ? (
        <EmployeeAttendanceTabs employeeId={employeeId} name={user?.fullName || user?.username} employee={user?.employee} />
      ) : (
        <Card>
          <EmptyState
            icon={UserRound}
            title="No employee record linked"
            description="Your user account isn't linked to an employee record yet. Please contact HR."
          />
        </Card>
      )}
    </>
  );
}
