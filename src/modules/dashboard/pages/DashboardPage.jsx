import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ClipboardCheck, LogOut, RotateCw, UserCheck, UserX } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Select } from '@/shared/forms/Fields';
import { DateNavigator } from '@/shared/forms/DateNavigator';
import { useAuth } from '@/shared/auth/AuthContext';
import { formatDate, formatNumber, todayISO } from '@/shared/utils/format';
import { useDashboardData } from '../hooks/useDashboardData';
import { HourlyActivityChart, RecentActivity, SourceBreakdown } from '../components/ActivityCharts';
import {
  AttentionCard,
  BreakdownCard,
  EarliestArrivalsCard,
  FaceQualityCard,
  KpiCard,
  PeopleCard,
  PresenceCard,
} from '../components/DashboardWidgets';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || todayISO();
  const [companyId, setCompanyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const data = useDashboardData({ date, companyId, departmentId });
  const { loading, isToday } = data;
  const firstName = (user?.fullName || user?.username || '').split(' ')[0];

  const setDate = (d) => setSearchParams(d === todayISO() ? {} : { date: d }, { replace: true });
  const presentCount = data.present.length;

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-widest text-ink-faint uppercase">
            {isToday ? (
              <>
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                Live
              </>
            ) : (
              'Past day'
            )}
            <span>· {formatDate(date, 'EEEE, dd MMMM yyyy')}</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
            {isToday ? `${greeting()}${firstName ? `, ${firstName}` : ''}` : 'Attendance overview'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {loading
              ? 'Loading today’s attendance…'
              : isToday
                ? `${formatNumber(data.working.length)} working now · ${formatNumber(presentCount)} of ${formatNumber(data.expected)} employees have checked in today.`
                : `${formatNumber(presentCount)} of ${formatNumber(data.expected)} employees attended.`}
          </p>
        </div>
        <Button variant="secondary" icon={RotateCw} onClick={data.refetch} loading={data.fetching && !loading}>
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <DateNavigator date={date} onChange={setDate} />
          <div className="mx-1 hidden h-8 w-px bg-line md:block" aria-hidden="true" />
          <Select
            aria-label="Company"
            placeholder="All companies"
            options={data.companies.options}
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setDepartmentId('');
            }}
            wrapperClassName="w-full sm:w-60"
          />
          <Select
            aria-label="Department"
            placeholder="All departments"
            options={data.departments.options}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            wrapperClassName="w-full sm:w-52"
          />
        </div>
      </Card>

      {data.error && <ErrorBanner error={data.error} onRetry={data.refetch} title="Could not load attendance" className="mb-6" />}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard
          icon={UserCheck}
          tone="emerald"
          label="Present"
          value={formatNumber(presentCount)}
          sub={`of ${formatNumber(data.expected)} · ${data.rate}%`}
          progress={data.rate}
          loading={loading}
        />
        <KpiCard
          icon={UserCheck}
          tone={isToday ? 'emerald' : 'amber'}
          label={isToday ? 'Working now' : 'No check-out'}
          value={formatNumber(data.working.length)}
          sub={isToday ? 'Currently checked in' : 'Checked in, never out'}
          pulse={isToday && data.working.length > 0}
          loading={loading}
          delay={0.04}
        />
        <KpiCard icon={LogOut} tone="sky" label="Checked out" value={formatNumber(data.checkedOut.length)} sub="Finished for the day" loading={loading} delay={0.08} />
        <KpiCard icon={UserX} tone="zinc" label="Not checked in" value={formatNumber(data.notIn.length)} sub="Approved, no record" loading={loading} delay={0.12} />
        <KpiCard
          icon={ClipboardCheck}
          tone="brand"
          label="Pending approvals"
          value={formatNumber(data.pending.length)}
          sub="Awaiting HR review"
          to="/approvals"
          delay={0.16}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Presence + hourly */}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <PresenceCard data={data} loading={loading} />
        <div className="xl:col-span-2">
          <HourlyActivityChart records={data.records} loading={loading} />
        </div>
      </div>

      {/* People + latest activity */}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PeopleCard data={data} date={date} loading={loading} />
        </div>
        <RecentActivity records={data.latest} loading={loading} limit={6} />
      </div>

      {/* Breakdown + needs attention */}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <BreakdownCard data={data} loading={loading} />
        </div>
        <AttentionCard data={data} date={date} loading={loading} />
      </div>

      {/* Arrivals, face quality, capture source */}
      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <EarliestArrivalsCard data={data} date={date} loading={loading} />
        <FaceQualityCard data={data} loading={loading} />
        <SourceBreakdown records={data.records} loading={loading} />
      </div>
    </>
  );
}
