import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { addDays, format, parseISO } from 'date-fns';
import {
  Ban,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Crosshair,
  ListOrdered,
  Map as MapIcon,
  ScanFace,
} from 'lucide-react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Button } from '@/shared/ui/Button';
import { Card, CardBody, CardHeader } from '@/shared/ui/Card';
import { EmptyState, ErrorBanner } from '@/shared/ui/Feedback';
import { Skeleton } from '@/shared/ui/Spinner';
import { Input } from '@/shared/forms/Fields';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { formatDate, formatTime, todayISO } from '@/shared/utils/format';
import { attendanceTimeOf, companyNameOf, departmentNameOf, employeeCode, employeeName } from '@/shared/utils/entity';
import { useEmployee } from '@/modules/employees/hooks/useEmployees';
import { useDailySummary, useEmployeeDayRecords } from '../hooks/useAttendance';
import { DayTimeline } from '../components/DayTimeline';
import { AttendanceMap, toMapPoints } from '../components/AttendanceMap';
import { AttendanceDetailDrawer } from '../components/AttendanceDetailDrawer';
import { ManualAttendanceModal } from '../components/ManualAttendanceModal';
import { formatSimilarity } from '../components/attendanceColumns';
import { DayStory, DaySummaryHero, InfoChip, dayStatus } from '../components/DaySummary';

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

export default function EmployeeDayPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || todayISO();
  const setDate = (d) => {
    setSelectedId(null);
    setSearchParams({ date: d }, { replace: true });
  };

  const [selectedId, setSelectedId] = useState(null);
  const [openRecord, setOpenRecord] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);

  const employeeQ = useEmployee(id);
  const employee = employeeQ.data;
  const summaryQ = useDailySummary(id, date);
  const recordsQ = useEmployeeDayRecords(id, employeeCode(employee), date);

  const s = summaryQ.data ?? {};
  const status = dayStatus(s);
  const records = useMemo(() => recordsQ.data ?? [], [recordsQ.data]);
  const valid = useMemo(() => records.filter((r) => r.recordStatus !== 'CANCELLED'), [records]);
  const cancelled = records.filter((r) => r.recordStatus === 'CANCELLED');

  const points = useMemo(() => toMapPoints(valid), [valid]);
  const pointNumbers = useMemo(() => Object.fromEntries(points.map((p) => [p.id, p.n])), [points]);

  const faceScores = valid.filter((r) => r.faceSimilarity != null).map((r) => r.faceSimilarity);
  const avgFace = faceScores.length ? faceScores.reduce((a, b) => a + b, 0) / faceScores.length : null;
  const avgAccuracy = points.length ? Math.round(points.reduce((a, p) => a + (Number(p.accuracy) || 0), 0) / points.length) : null;

  const extras = (
    <>
      {avgFace != null && (
        <InfoChip icon={ScanFace}>
          Face match <span className="tabular font-semibold text-ink">{formatSimilarity(avgFace)}</span>
        </InfoChip>
      )}
      {avgAccuracy != null && (
        <InfoChip icon={Crosshair}>
          GPS <span className="tabular font-semibold text-ink">± {avgAccuracy} m</span>
        </InfoChip>
      )}
    </>
  );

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

      {/* 1 · Summary */}
      <Card>
        <CardBody className="p-6">
          {summaryQ.isLoading ? (
            <div className="flex gap-6">
              <Skeleton className="size-44 rounded-full" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-20 w-full" />
              </div>
            </div>
          ) : status.key === 'none' ? (
            <EmptyState icon={CalendarClock} title="No attendance on this day" description="No check-ins or check-outs were recorded. Use the arrows to move to another day." />
          ) : (
            <DaySummaryHero summary={s} name={employeeName(employee)} extras={extras} />
          )}
        </CardBody>
      </Card>

      {status.key !== 'none' && !summaryQ.isLoading && (
        <>
          {/* 2 · Timeline */}
          <Card className="mt-6">
            <CardHeader title="Timeline" description="Local time · hover a block to see its times" icon={CalendarClock} />
            <CardBody>
              <DayTimeline timeline={s.timeline ?? []} summary={s} />
            </CardBody>
          </Card>

          {/* 3 · Story + map */}
          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <Card className="flex flex-col lg:col-span-2">
              <CardHeader title="How the day went" description="Tap a check-in or check-out to find it on the map" icon={ListOrdered} />
              <div className="scrollbar-thin max-h-[560px] flex-1 overflow-y-auto px-3 py-3">
                {recordsQ.isLoading || employeeQ.isLoading ? (
                  <div className="space-y-3 p-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <DayStory
                    timeline={s.timeline ?? []}
                    summary={s}
                    records={valid}
                    pointNumbers={pointNumbers}
                    selectedId={selectedId}
                    onSelect={(r) => (pointNumbers[r.id] ? setSelectedId(r.id) : setOpenRecord(r))}
                    onOpen={setOpenRecord}
                  />
                )}
                {cancelled.length > 0 && (
                  <div className="mx-2 mt-4 rounded-xl border border-dashed border-line p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                      <Ban className="size-3.5" aria-hidden="true" />
                      {cancelled.length} cancelled record{cancelled.length > 1 ? 's' : ''} (not counted)
                    </p>
                    <ul className="mt-2 space-y-1">
                      {cancelled.map((r) => (
                        <li key={r.id}>
                          <button type="button" onClick={() => setOpenRecord(r)} className="tabular text-xs text-ink-faint line-through hover:text-ink">
                            {formatTime(attendanceTimeOf(r))} · {r.attendanceType === 'CHECK_OUT' ? 'Check-out' : 'Check-in'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader
                title="Where they checked in and out"
                description="Pins are numbered in order · circles show GPS accuracy"
                icon={MapIcon}
              />
              <CardBody className="p-3">
                {recordsQ.error ? (
                  <ErrorBanner error={recordsQ.error} onRetry={recordsQ.refetch} title="Could not load locations" />
                ) : recordsQ.isLoading || employeeQ.isLoading ? (
                  <Skeleton className="h-[540px] w-full rounded-xl" />
                ) : (
                  <AttendanceMap points={points} selectedId={selectedId} onSelect={setSelectedId} className="h-[540px]" />
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}

      <AttendanceDetailDrawer record={openRecord} onClose={() => setOpenRecord(null)} canCancel={false} hideDayLink />
      <ManualAttendanceModal open={manualOpen} onClose={() => setManualOpen(false)} employee={employee} />
    </>
  );
}
