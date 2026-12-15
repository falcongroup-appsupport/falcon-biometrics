import { Link } from 'react-router';
import { ArrowRight, CalendarClock, Clock3, ListOrdered } from 'lucide-react';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { todayISO } from '@/shared/utils/format';
import { useDailySummary } from '../hooks/useAttendance';
import { DayTimeline } from './DayTimeline';
import { DayStory, DaySummaryHero, dayStatus } from './DaySummary';

const SectionTitle = ({ icon: Icon, children }) => (
  <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-ink">
    <Icon className="size-4 text-ink-faint" aria-hidden="true" />
    {children}
  </h3>
);

/** Daily summary used in the employee tabs and "My attendance". dayHref links to the full day page with map. */
export function DailySummaryPanel({ employeeId, date, dayHref, name }) {
  const { data, isLoading, error, refetch } = useDailySummary(employeeId, date);

  if (error) return <ErrorBanner error={error} onRetry={refetch} title="Could not load daily summary" />;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex gap-6">
          <Skeleton className="size-44 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  const s = data ?? {};
  if (dayStatus(s).key === 'none') {
    return <EmptyState icon={Clock3} title="No attendance on this day" description="No check-ins or check-outs were recorded." />;
  }

  return (
    <div className="space-y-8">
      <DaySummaryHero summary={s} name={name} />

      <section>
        <SectionTitle icon={CalendarClock}>Timeline</SectionTitle>
        <DayTimeline timeline={s.timeline ?? []} live={date === todayISO() && s.currentlyCheckedIn} />
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle icon={ListOrdered}>How the day went</SectionTitle>
          {dayHref && (
            <Link
              to={dayHref}
              className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              See locations on the map <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="max-w-2xl">
          <DayStory timeline={s.timeline ?? []} />
        </div>
      </section>
    </div>
  );
}
