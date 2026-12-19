import { usePersistentState } from '@/shared/hooks/usePersistentState';
import { useSearchParams } from 'react-router';
import { Activity, ClipboardCheck, LogOut, RotateCcw, RotateCw, UserCheck, UserX } from 'lucide-react';
import { PageHeader, SectionHeading } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { Select } from '@/shared/forms/Fields';
import { DateNavigator } from '@/shared/forms/DateNavigator';
import { useAuth } from '@/shared/auth/AuthContext';
import { formatDate, formatNumber, todayISO } from '@/shared/utils/format';
import { useDashboardData } from '../hooks/useDashboardData';
import { nowInTz } from '@/shared/time/timezone';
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
  const h = nowInTz().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [savedDate, setSavedDate] = usePersistentState('dashboard.date', null);
  const date = searchParams.get('date') || savedDate || todayISO();
  const [companyId, setCompanyId] = usePersistentState('dashboard.companyId', '');
  const [departmentId, setDepartmentId] = usePersistentState('dashboard.departmentId', '');

  const data = useDashboardData({ date, companyId, departmentId });
  const { loading, isToday } = data;
  const firstName = (user?.fullName || user?.username || '').split(' ')[0];

  const setDate = (d) => {
    setSavedDate(d === todayISO() ? null : d);
    setSearchParams(d === todayISO() ? {} : { date: d }, { replace: true });
  };
  const resetFilters = () => {
    setDate(todayISO());
    setCompanyId('');
    setDepartmentId('');
  };
  const dirty = date !== todayISO() || !!companyId || !!departmentId;
  const presentCount = data.present.length;

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Main' }, { label: 'Dashboard' }]}
        title={isToday ? `${greeting()}${firstName ? `, ${firstName}` : ''}` : 'Attendance overview'}
        badge={
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] font-semibold tracking-widest text-ink uppercase">
            {isToday ? (
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-500 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-brand-500" />
              </span>
            ) : (
              <span className="size-2 rounded-full bg-ink-faint" aria-hidden="true" />
            )}
            {isToday ? 'Live' : 'Past day'} · {formatDate(date, 'dd MMM yyyy')}
          </span>
        }
        description={
          loading
            ? 'Loading today’s attendance…'
            : isToday
              ? `${formatNumber(data.working.length)} working now · ${formatNumber(presentCount)} of ${formatNumber(data.expected)} employees have checked in today.`
              : `${formatNumber(presentCount)} of ${formatNumber(data.expected)} employees attended on ${formatDate(date, 'EEEE, dd MMMM')}.`
        }
        actions={
          <Button variant="secondary" icon={RotateCw} onClick={data.refetch} loading={data.fetching && !loading}>
            Refresh
          </Button>
        }
      />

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
          <Button variant="secondary" icon={RotateCcw} onClick={resetFilters} disabled={!dirty} title="Clear all filters" className="sm:ml-auto">
            Reset
          </Button>
        </div>
      </Card>

      {data.error && <ErrorBanner error={data.error} onRetry={data.refetch} title="Could not load attendance" className="mb-6" />}

      {/* KPIs */}
      <SectionHeading icon={Activity} title={isToday ? "Today's attendance snapshot" : 'Attendance snapshot'} aside={isToday ? 'Live sync · every minute' : formatDate(date, 'EEE, dd MMM yyyy')} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard
          icon={UserCheck}
          tone="emerald"
          label="Present"
          value={formatNumber(presentCount)}
          sub={`of ${formatNumber(data.expected)} · ${data.rate}%`}
          progress={data.rate}
          loading={loading}
          tag={isToday ? 'Live' : undefined}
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
        <KpiCard tag={isToday ? 'Live' : undefined} icon={LogOut} tone="sky" label="Checked out" value={formatNumber(data.checkedOut.length)} sub="Finished for the day" loading={loading} delay={0.08} />
        <KpiCard tag={isToday ? 'Live' : undefined} icon={UserX} tone="red" label="Not checked in" value={formatNumber(data.notIn.length)} sub="Approved, no record" loading={loading} delay={0.12} />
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
