import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { addDays, format, parseISO } from 'date-fns';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Clock3,
  Coffee,
  Gauge,
  Layers,
  ListOrdered,
  LogIn,
  LogOut,
  Map as MapIcon,
  ScanFace,
  Timer,
} from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { Badge, EnumBadge } from '@/shared/ui/Badge';
import { StatCard } from '@/shared/ui/StatCard';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { Input } from '@/shared/forms/Fields';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE } from '@/shared/utils/enums';
import { cn } from '@/shared/utils/cn';
import { formatDate, formatDurationShort, formatHours, formatTime, humanize, todayISO } from '@/shared/utils/format';
import { attendanceTimeOf, companyNameOf, departmentNameOf, employeeCode, employeeName, locationOf } from '@/shared/utils/entity';
import { useEmployee } from '@/modules/employees/hooks/useEmployees';
import { useDailySummary, useEmployeeDayRecords } from '../hooks/useAttendance';
import { DayTimeline } from '../components/DayTimeline';
import { AttendanceMap, toMapPoints } from '../components/AttendanceMap';
import { AttendanceDetailDrawer } from '../components/AttendanceDetailDrawer';
import { ManualAttendanceModal } from '../components/ManualAttendanceModal';
import { formatSimilarity } from '../components/attendanceColumns';

/** Match a timeline boundary to the record that created it (same type, within 2 min) */
const findRecord = (records, type, iso) => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  let best = null;
  let bestDiff = 120_000;
  records.forEach((r) => {
    if (r.attendanceType !== type || r.recordStatus === 'CANCELLED') return;
    const diff = Math.abs(new Date(attendanceTimeOf(r)).getTime() - t);
    if (diff <= bestDiff) {
      best = r;
      bestDiff = diff;
    }
  });
  return best;
};

const shortAddress = (r) => {
  const a = locationOf(r)?.address ?? r?.reportedWorkLocation;
  return a ? a.split(' - ').slice(0, 2).join(' - ') : null;
};

function DateNavigator({ date, onChange }) {
  const today = todayISO();
  const shift = (n) => onChange(format(addDays(parseISO(date), n), 'yyyy-MM-dd'));
  return (
    <div className="flex items-center gap-1.5">
      <Button size="icon" variant="secondary" aria-label="Previous day" onClick={() => shift(-1)}>
        <ChevronLeft className="size-4" />
      </Button>
      <Input type="date" aria-label="Date" value={date} max={today} onChange={(e) => e.target.value && onChange(e.target.value)} wrapperClassName="w-40" />
      <Button size="icon" variant="secondary" aria-label="Next day" disabled={date >= today} onClick={() => shift(1)}>
        <ChevronRight className="size-4" />
      </Button>
      {date !== today && (
        <Button variant="ghost" size="sm" onClick={() => onChange(today)}>
          Today
        </Button>
      )}
    </div>
  );
}

function EventList({ records, pointNumbers, selectedId, onSelect, onOpen, loading }) {
  if (loading) {
    return (
      <div className="space-y-3 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (!records.length) return <EmptyState icon={ListOrdered} title="No records" description="Nothing was recorded on this day." />;

  return (
    <ol className="divide-y divide-line">
      {records.map((r) => {
        const n = pointNumbers[r.id];
        const cancelled = r.recordStatus === 'CANCELLED';
        const isIn = r.attendanceType === 'CHECK_IN';
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => (n ? onSelect(r.id) : onOpen(r))}
              onDoubleClick={() => onOpen(r)}
              className={cn(
                'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2 focus-visible:outline-none',
                selectedId === r.id && 'bg-brand-600/5',
                cancelled && 'opacity-55',
              )}
            >
              <span
                className={cn(
                  'tabular mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white',
                  !n ? 'bg-zinc-400 dark:bg-zinc-700' : isIn ? 'bg-series-in' : 'bg-series-out',
                )}
                aria-hidden="true"
              >
                {n ?? '–'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular text-sm font-semibold text-ink">{formatTime(attendanceTimeOf(r))}</span>
                  <EnumBadge map={ATTENDANCE_TYPE} value={r.attendanceType} />
                  {cancelled && <Badge tone="danger">Cancelled</Badge>}
                  {r.attendanceSource === 'HR_MANUAL' && <Badge tone="warning">Manual</Badge>}
                </div>
                <p className="mt-1 truncate text-xs text-ink-muted" title={locationOf(r)?.address ?? undefined}>
                  {shortAddress(r) ?? 'No location'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-ink-faint">
                  {[
                    r.faceSimilarity != null && `Face ${formatSimilarity(r.faceSimilarity)}${r.matchedPose ? ` · ${humanize(r.matchedPose)}` : ''}`,
                    locationOf(r)?.accuracy != null && `± ${Math.round(locationOf(r).accuracy)} m`,
                    r.attendanceSource && r.attendanceSource !== 'HR_MANUAL' && ATTENDANCE_SOURCE[r.attendanceSource]?.label,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <span className="mt-0.5 shrink-0 text-[11px] font-medium text-brand-600 dark:text-brand-400" onClick={(e) => { e.stopPropagation(); onOpen(r); }}>
                Details
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function SessionsTable({ sessions }) {
  if (!sessions.length) return <EmptyState icon={Layers} title="No working sessions" />;
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="text-xs text-ink-muted">
            {['#', 'Check-in', 'Check-out', 'Worked', 'Break after', 'Check-in location', 'Check-out location'].map((h) => (
              <th key={h} className="border-b border-line bg-surface-2/60 px-4 py-2.5 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.n}>
              <td className="tabular border-b border-line px-4 py-3 font-mono text-xs text-ink-faint">{s.n}</td>
              <td className="border-b border-line px-4 py-3 whitespace-nowrap">
                <p className="tabular font-medium text-ink">{formatTime(s.start)}</p>
                {s.inRecord?.faceSimilarity != null && <p className="font-mono text-[11px] text-ink-faint">Face {formatSimilarity(s.inRecord.faceSimilarity)}</p>}
              </td>
              <td className="border-b border-line px-4 py-3 whitespace-nowrap">
                {s.end ? (
                  <>
                    <p className="tabular font-medium text-ink">{formatTime(s.end)}</p>
                    {s.outRecord?.faceSimilarity != null && <p className="font-mono text-[11px] text-ink-faint">Face {formatSimilarity(s.outRecord.faceSimilarity)}</p>}
                  </>
                ) : (
                  <Badge tone="success" dot>
                    Still working
                  </Badge>
                )}
              </td>
              <td className="tabular border-b border-line px-4 py-3 font-medium whitespace-nowrap text-ink">{formatDurationShort(s.duration)}</td>
              <td className="tabular border-b border-line px-4 py-3 whitespace-nowrap text-ink-muted">{s.breakAfter != null ? formatDurationShort(s.breakAfter) : '—'}</td>
              <td className="max-w-56 border-b border-line px-4 py-3">
                <p className="truncate text-xs text-ink-muted" title={locationOf(s.inRecord)?.address ?? undefined}>
                  {shortAddress(s.inRecord) ?? '—'}
                </p>
              </td>
              <td className="max-w-56 border-b border-line px-4 py-3">
                <p className="truncate text-xs text-ink-muted" title={locationOf(s.outRecord)?.address ?? undefined}>
                  {shortAddress(s.outRecord) ?? '—'}
                </p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function EmployeeDayPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || todayISO();
  const setDate = (d) => setSearchParams({ date: d }, { replace: true });

  const [selectedId, setSelectedId] = useState(null);
  const [openRecord, setOpenRecord] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);

  const employeeQ = useEmployee(id);
  const employee = employeeQ.data;
  const summaryQ = useDailySummary(id, date);
  const recordsQ = useEmployeeDayRecords(id, employeeCode(employee), date);

  const s = summaryQ.data ?? {};
  const records = useMemo(() => recordsQ.data ?? [], [recordsQ.data]);

  const points = useMemo(() => toMapPoints(records.filter((r) => r.recordStatus !== 'CANCELLED')), [records]);
  const pointNumbers = useMemo(() => Object.fromEntries(points.map((p) => [p.id, p.n])), [points]);

  const sessions = useMemo(() => {
    const tl = s.timeline ?? [];
    return tl
      .map((seg, i) => ({ seg, next: tl[i + 1] }))
      .filter(({ seg }) => seg.type === 'WORKING')
      .map(({ seg, next }, i) => ({
        n: i + 1,
        start: seg.startTime,
        end: seg.endTime,
        duration: seg.durationSeconds,
        breakAfter: next?.type === 'BREAK' ? next.durationSeconds : null,
        inRecord: findRecord(records, 'CHECK_IN', seg.startTime),
        outRecord: findRecord(records, 'CHECK_OUT', seg.endTime),
      }));
  }, [s.timeline, records]);

  const faceScores = records.filter((r) => r.faceSimilarity != null && r.recordStatus !== 'CANCELLED').map((r) => r.faceSimilarity);
  const avgFace = faceScores.length ? faceScores.reduce((a, b) => a + b, 0) / faceScores.length : null;
  const minFace = faceScores.length ? Math.min(...faceScores) : null;
  const workRatio = s.totalElapsedSeconds ? Math.round((s.totalWorkingSeconds / s.totalElapsedSeconds) * 100) : null;
  const loading = summaryQ.isLoading;
  const hasActivity = !!(s.totalCheckIns || s.totalCheckOuts || s.timeline?.length);
  const isToday = date === todayISO();

  if (employeeQ.error) {
    return (
      <>
        <PageHeader title="Daily attendance" backTo={`/employees/${id}`} backLabel="Employee" />
        <ErrorBanner error={employeeQ.error} onRetry={employeeQ.refetch} title="Could not load employee" />
      </>
    );
  }

  return (
    <>
      <PageHeader
        backTo={`/employees/${id}`}
        backLabel={employeeName(employee) || 'Employee'}
        eyebrow={`Daily attendance · ${formatDate(date, 'EEEE')}`}
        title={employeeQ.isLoading ? <Skeleton className="h-8 w-56" /> : `${employeeName(employee)} · ${formatDate(date, 'dd MMM yyyy')}`}
        description={[employeeCode(employee), companyNameOf(employee), departmentNameOf(employee)].filter(Boolean).join(' · ')}
        actions={
          <>
            <DateNavigator date={date} onChange={setDate} />
            {employee?.registrationStatus === 'APPROVED' && can(user, 'manualAttendance') && (
              <Button icon={ClipboardPen} onClick={() => setManualOpen(true)}>
                Manual entry
              </Button>
            )}
          </>
        }
      />

      {summaryQ.error && <ErrorBanner error={summaryQ.error} onRetry={summaryQ.refetch} title="Could not load daily summary" className="mb-6" />}

      <div className="mb-4 flex flex-wrap gap-2">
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
        {!loading && hasActivity && !s.currentlyCheckedIn && !s.incompleteAttendance && (
          <Badge tone="neutral" dot>
            Day complete
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Worked" value={formatHours(s.totalWorkingHours, s.totalWorkingSeconds)} hint={workRatio != null ? `${workRatio}% of elapsed time` : undefined} icon={Timer} accent loading={loading} />
        <StatCard label="Break" value={formatHours(s.totalBreakHours, s.totalBreakSeconds)} hint={`${Math.max(0, sessions.length - 1)} break${sessions.length - 1 === 1 ? '' : 's'}`} icon={Coffee} loading={loading} />
        <StatCard label="Elapsed" value={formatHours(s.totalElapsedHours, s.totalElapsedSeconds)} hint="First check-in → last check-out" icon={Clock3} loading={loading} />
        <StatCard label="Sessions" value={sessions.length} hint={`${s.totalCheckIns ?? 0} in · ${s.totalCheckOuts ?? 0} out`} icon={Layers} loading={loading} />
        <StatCard label="First check-in" value={formatTime(s.firstCheckIn)} icon={LogIn} loading={loading} />
        <StatCard label="Last check-out" value={formatTime(s.lastCheckOut)} hint={s.currentlyCheckedIn ? 'Still checked in' : undefined} icon={LogOut} loading={loading} />
        <StatCard label="Avg face match" value={formatSimilarity(avgFace)} hint={minFace != null ? `Lowest ${formatSimilarity(minFace)}` : undefined} icon={ScanFace} loading={recordsQ.isLoading} />
        <StatCard
          label="GPS accuracy"
          value={points.length ? `± ${Math.round(points.reduce((a, p) => a + (Number(p.accuracy) || 0), 0) / points.length)} m` : '—'}
          hint={`${points.length} located record${points.length === 1 ? '' : 's'}`}
          icon={Gauge}
          loading={recordsQ.isLoading}
        />
      </div>

      <Card className="mt-6">
        <CardHeader title="Timeline" description="Local time · hover a block for details" icon={CalendarClock} />
        <CardBody>
          {loading ? (
            <Skeleton className="h-20 w-full" />
          ) : hasActivity ? (
            <DayTimeline timeline={s.timeline ?? []} live={isToday && s.currentlyCheckedIn} />
          ) : (
            <EmptyState icon={CalendarClock} title="No attendance on this day" description="No check-ins or check-outs were recorded." />
          )}
        </CardBody>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Locations"
            description="Numbered in order · dashed line shows movement · circles show GPS accuracy"
            icon={MapIcon}
          />
          <CardBody className="p-3">
            {recordsQ.error ? (
              <ErrorBanner error={recordsQ.error} onRetry={recordsQ.refetch} title="Could not load records" />
            ) : recordsQ.isLoading || employeeQ.isLoading ? (
              <Skeleton className="h-[440px] w-full rounded-xl" />
            ) : (
              <AttendanceMap points={points} selectedId={selectedId} onSelect={setSelectedId} className="h-[440px]" />
            )}
          </CardBody>
        </Card>

        <Card className="flex flex-col lg:col-span-2">
          <CardHeader
            title="Events"
            description="Click to locate on the map"
            icon={ListOrdered}
            actions={<span className="tabular text-xs text-ink-faint">{records.length} records</span>}
          />
          <div className="scrollbar-thin max-h-[464px] flex-1 overflow-y-auto">
            <EventList
              records={records}
              pointNumbers={pointNumbers}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onOpen={setOpenRecord}
              loading={recordsQ.isLoading || employeeQ.isLoading}
            />
          </div>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Working sessions" description="Each check-in → check-out pair from the daily summary" icon={Layers} />
        {loading ? (
          <div className="p-5">
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <SessionsTable sessions={sessions} />
        )}
      </Card>

      <AttendanceDetailDrawer
        record={openRecord}
        onClose={() => setOpenRecord(null)}
        canCancel={false}
        hideDayLink
      />
      <ManualAttendanceModal open={manualOpen} onClose={() => setManualOpen(false)} employee={employee} />
    </>
  );
}
