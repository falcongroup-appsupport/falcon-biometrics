import { Link } from 'react-router';
import { ArrowRight, Clock3, Coffee, LogIn, LogOut, Timer } from 'lucide-react';
import { Badge } from '@/shared/ui/Badge';
import { StatCard } from '@/shared/ui/StatCard';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { formatHours, formatTime, todayISO } from '@/shared/utils/format';
import { useDailySummary } from '../hooks/useAttendance';
import { DayTimeline } from './DayTimeline';

/** Compact daily summary used in the employee tabs and "My attendance". dayHref links to the full day page. */
export function DailySummaryPanel({ employeeId, date, dayHref }) {
  const { data, isLoading, error, refetch } = useDailySummary(employeeId, date);

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load daily summary" />;

  const s = data ?? {};
  const hasActivity = !!(s.totalCheckIns || s.totalCheckOuts || s.timeline?.length);
  const workRatio = s.totalElapsedSeconds ? Math.round((s.totalWorkingSeconds / s.totalElapsedSeconds) * 100) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {s.currentlyCheckedIn && (
          <Badge tone="success" dot>
            Currently checked in
          </Badge>
        )}
        {s.incompleteAttendance && (
          <Badge tone="warning" dot>
            Incomplete attendance
          </Badge>
        )}
        {dayHref && hasActivity && (
          <Link
            to={dayHref}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            Full day view with map <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Worked" value={formatHours(s.totalWorkingHours, s.totalWorkingSeconds)} hint={workRatio != null ? `${workRatio}% of elapsed` : undefined} icon={Timer} accent loading={isLoading} />
        <StatCard label="Break" value={formatHours(s.totalBreakHours, s.totalBreakSeconds)} icon={Coffee} loading={isLoading} />
        <StatCard label="Elapsed" value={formatHours(s.totalElapsedHours, s.totalElapsedSeconds)} icon={Clock3} loading={isLoading} />
        <StatCard label="First check-in" value={formatTime(s.firstCheckIn)} hint={`${s.totalCheckIns ?? 0} check-ins`} icon={LogIn} loading={isLoading} />
        <StatCard label="Last check-out" value={formatTime(s.lastCheckOut)} hint={`${s.totalCheckOuts ?? 0} check-outs`} icon={LogOut} loading={isLoading} />
      </div>

      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : hasActivity ? (
        <DayTimeline timeline={s.timeline ?? []} live={date === todayISO() && s.currentlyCheckedIn} />
      ) : (
        <EmptyState icon={Clock3} title="No attendance on this day" description="No check-ins or check-outs were recorded." />
      )}
    </div>
  );
}
