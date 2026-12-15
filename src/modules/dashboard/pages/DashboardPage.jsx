import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CalendarCheck, ClipboardCheck, LogIn, LogOut, RotateCw, ScanFace, ShieldAlert } from 'lucide-react';
import { Skeleton } from '@/shared/ui/Spinner';
import { formatSimilarity } from '@/modules/attendance/components/attendanceColumns';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { StatCard } from '@/shared/ui/StatCard';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Input, Select } from '@/shared/forms/Fields';
import { formatDate, formatNumber, formatTime, todayISO } from '@/shared/utils/format';
import { attendanceTimeOf, employeeCode, employeeName, locationOf } from '@/shared/utils/entity';
import { useCompanyOptions, useDepartmentOptions } from '@/modules/organization/hooks/useOrganization';
import { useAttendanceDashboard, useAttendanceRecords } from '@/modules/attendance/hooks/useAttendance';
import { usePendingEmployees } from '@/modules/employees/hooks/useEmployees';
import { PersonCell } from '@/shared/ui/Avatar';
import { DashboardBreakdowns, DashboardMetrics } from '../components/DashboardMetrics';
import { HourlyActivityChart, RecentActivity, SourceBreakdown } from '../components/ActivityCharts';

/** Max records pulled for the day's charts — raise if a single day exceeds it */
const DAY_SAMPLE_SIZE = 500;

export default function DashboardPage() {
  const [date, setDate] = useState(todayISO);
  const [companyId, setCompanyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const companies = useCompanyOptions();
  const departments = useDepartmentOptions(companyId);

  const scope = useMemo(() => ({ date, companyId, departmentId }), [date, companyId, departmentId]);
  const dashboard = useAttendanceDashboard(scope);

  const dayRecords = useAttendanceRecords(
    {
      fromDate: date,
      toDate: date,
      companyId,
      departmentId,
      recordStatus: 'VALID',
      page: 0,
      size: DAY_SAMPLE_SIZE,
      sortBy: 'attendanceTime',
      sortDirection: 'DESC',
    },
    { refetchInterval: 60_000 },
  );
  const pending = usePendingEmployees();

  const records = useMemo(() => dayRecords.data?.items ?? [], [dayRecords.data]);
  const checkIns = records.filter((r) => r.attendanceType === 'CHECK_IN').length;
  const checkOuts = records.filter((r) => r.attendanceType === 'CHECK_OUT').length;
  const uniqueEmployees = new Set(records.map((r) => r.employeeId ?? employeeCode(r))).size;
  // The backend doesn't return isMocked yet — show the alert card only once it does
  const mockReported = records.some((r) => locationOf(r)?.isMocked != null);
  const mocked = records.filter((r) => locationOf(r)?.isMocked);
  const lowestMatches = records
    .filter((r) => r.faceSimilarity != null)
    .sort((a, b) => a.faceSimilarity - b.faceSimilarity)
    .slice(0, 5);
  const isToday = date === todayISO();

  const refresh = () => {
    dashboard.refetch();
    dayRecords.refetch();
    pending.refetch();
  };

  return (
    <>
      <PageHeader
        eyebrow={isToday ? 'Live · refreshes every minute' : 'Historical view'}
        title="Attendance dashboard"
        description={`Overview for ${formatDate(date, 'EEEE, dd MMMM yyyy')}`}
        actions={
          <Button variant="secondary" icon={RotateCw} onClick={refresh} loading={dashboard.isFetching || dayRecords.isFetching}>
            Refresh
          </Button>
        }
      />

      {/* Filters — one row above the charts */}
      <Card className="mb-6">
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <Input type="date" label="Date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} />
          <Select
            label="Company"
            placeholder="All companies"
            options={companies.options}
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setDepartmentId('');
            }}
          />
          <Select
            label="Department"
            placeholder="All departments"
            options={departments.options}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          />
        </div>
      </Card>

      <div className="space-y-6">
        <DashboardMetrics query={dashboard} />

        {dayRecords.error && <ErrorBanner error={dayRecords.error} onRetry={dayRecords.refetch} title="Could not load the day's records" />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Employees seen" value={formatNumber(uniqueEmployees)} hint="With a valid record" icon={CalendarCheck} accent loading={dayRecords.isLoading} />
          <StatCard label="Check-ins" value={formatNumber(checkIns)} icon={LogIn} loading={dayRecords.isLoading} />
          <StatCard label="Check-outs" value={formatNumber(checkOuts)} icon={LogOut} loading={dayRecords.isLoading} />
          <StatCard
            label="Pending approvals"
            value={formatNumber(pending.data?.length ?? 0)}
            hint="Awaiting HR verification"
            icon={ClipboardCheck}
            loading={pending.isLoading}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <HourlyActivityChart records={records} loading={dayRecords.isLoading} />
            <div className="grid gap-6 md:grid-cols-2">
              <SourceBreakdown records={records} loading={dayRecords.isLoading} />
              {mockReported ? (
                <Card>
                  <CardHeader
                    title="Mock location alerts"
                    description="Records where the device reported a fake GPS"
                    icon={ShieldAlert}
                  />
                  <CardBody className="space-y-3">
                    {mocked.length === 0 ? (
                      <p className="text-sm text-ink-muted">No mocked locations detected for this day.</p>
                    ) : (
                      mocked.slice(0, 5).map((r) => <PersonCell key={r.id} name={employeeName(r)} sub={employeeCode(r)} />)
                    )}
                    {mocked.length > 5 && <p className="text-xs text-ink-faint">+{mocked.length - 5} more</p>}
                  </CardBody>
                </Card>
              ) : (
                <Card>
                  <CardHeader
                    title="Lowest face-match scores"
                    description="Weakest biometric matches for this day"
                    icon={ScanFace}
                  />
                  <CardBody className="space-y-3">
                    {dayRecords.isLoading ? (
                      <Skeleton className="h-32 w-full" />
                    ) : lowestMatches.length === 0 ? (
                      <p className="text-sm text-ink-muted">No face-verified records for this day.</p>
                    ) : (
                      lowestMatches.map((r) => (
                        <div key={r.id} className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <PersonCell name={employeeName(r)} sub={formatTime(attendanceTimeOf(r))} />
                          </div>
                          <span className="tabular font-mono text-sm text-ink">{formatSimilarity(r.faceSimilarity)}</span>
                        </div>
                      ))
                    )}
                  </CardBody>
                </Card>
              )}
            </div>
          </div>
          <div className="space-y-6">
            <RecentActivity records={records} loading={dayRecords.isLoading} />
            {(pending.data?.length ?? 0) > 0 && (
              <Link
                to="/approvals"
                className="group flex items-center justify-between rounded-2xl border border-brand-600/40 bg-brand-600/5 px-5 py-4 transition-colors hover:bg-brand-600/10"
              >
                <div>
                  <p className="font-display text-sm font-semibold text-ink">
                    {pending.data.length} employee{pending.data.length > 1 ? 's' : ''} waiting for approval
                  </p>
                  <p className="text-xs text-ink-muted">Verify identity and assign company & department</p>
                </div>
                <ArrowRight className="size-4 text-brand-600 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        <DashboardBreakdowns data={dashboard.data} />

        {dayRecords.data && dayRecords.data.total > records.length && (
          <p className="text-xs text-ink-faint">
            Charts use the latest {formatNumber(records.length)} of {formatNumber(dayRecords.data.total)} records for this day.
          </p>
        )}
      </div>
    </>
  );
}
