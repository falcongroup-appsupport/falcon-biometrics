import { useState } from 'react';
import { Link } from 'react-router';
import {
  Building2,
  CalendarClock,
  ClipboardPen,
  Crosshair,
  ExternalLink,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  PencilLine,
  ScanFace,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { Drawer } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { EnumBadge } from '@/shared/ui/Badge';
import { KeyValueGrid } from '@/shared/ui/KeyValueGrid';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatDateTime, formatTime, humanize } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
import {
  attendanceTimeOf,
  companyNameOf,
  departmentNameOf,
  employeeCode,
  employeeName,
  locationOf,
} from '@/shared/utils/entity';
import { Skeleton } from '@/shared/ui/Spinner';
import { ErrorBanner } from '@/shared/ui/Feedback';
import { formatSimilarity } from '@/shared/utils/format';
import { AttendancePhoto, PhotoMeta } from './AttendancePhoto';
import { AttendanceMap, toMapPoints } from './AttendanceMap';
import { useAttendanceRecord } from '../hooks/useAttendance';
import { EditAttendanceTimeModal } from './EditAttendanceTimeModal';
import { useUserName } from '@/modules/users/hooks/useUserName';

/** Section card: tinted icon + title, then content */
const Section = ({ title, icon: Icon, tone = 'brand', children, aside }) => (
  <section className="rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(23_35_31/0.04)]">
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2.5 text-sm font-semibold text-ink">
        {Icon && (
          <span className={cn('grid size-8 place-items-center rounded-lg', TONE_TILE[tone])}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
        {title}
      </h3>
      {aside}
    </div>
    {children}
  </section>
);

const TONE_TILE = {
  brand: 'bg-brand-600/10 text-brand-700 dark:text-brand-300',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  red: 'bg-red-500/10 text-red-600 dark:text-red-300',
  violet: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  sky: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
};

/** Small fact tile in the summary strip */
const Fact = ({ icon: Icon, label, value, sub, children }) => (
  <div className="min-w-0 rounded-xl border border-line bg-surface p-3">
    <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-faint">
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </p>
    <p className="tabular mt-1 truncate font-display text-[17px] leading-tight font-bold text-ink">{value}</p>
    {sub && <p className="mt-0.5 truncate text-[11px] text-ink-muted">{sub}</p>}
    {children}
  </div>
);

const mono = (v) => (v ? <span className="font-mono text-xs break-all">{v}</span> : '—');

/**
 * Record detail panel. `record` may be a full list row or just { id } (from a ?record= link);
 * either way the latest version is loaded with GET /attendance/records/{id} (10.3).
 * "Edit time" (PATCH /records/{id}/time) is built in for ADMIN/HR — pass canEdit={false} to hide it.
 */
export function AttendanceDetailDrawer({ record: initial, onClose, onCancelRecord, canCancel, canEdit = true, hideDayLink = false }) {
  const { user } = useAuth();
  const nameOf = useUserName();
  const [editing, setEditing] = useState(false);
  const fresh = useAttendanceRecord(initial?.id);
  const isFullRow = !!initial?.attendanceType;
  const record = fresh.data ?? (isFullRow ? initial : null);
  const loc = locationOf(record);
  const dayHref =
    !hideDayLink && record?.employeeId && can(user, 'employees')
      ? `/employees/${record.employeeId}/day?date=${record.attendanceDate ?? formatDate(attendanceTimeOf(record), 'yyyy-MM-dd')}`
      : null;
  const hasCoords = loc?.latitude != null && loc?.longitude != null;
  const mapUrl = hasCoords ? `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}` : null;
  const cancellable = canCancel && record?.recordStatus !== 'CANCELLED';
  const editable = canEdit && can(user, 'editAttendance') && !!record && record.recordStatus !== 'CANCELLED';
  const isEdited = record?.recordStatus === 'EDITED';
  // On an edited record the backend stores the edit reason in manualReason
  const isManual = record?.attendanceSource === 'HR_MANUAL' || (!isEdited && !!record?.reason) || !!record?.reportedWorkLocation;
  const isBiometric = record?.faceSimilarity != null || !!record?.matchedPose;

  return (
    <>
    <Drawer
      open={!!initial}
      onClose={onClose}
      size="lg"
      icon={FileText}
      title="Attendance record"
      description={record ? `${employeeName(record) || 'Employee'} · ${formatDateTime(attendanceTimeOf(record))}` : initial ? `Record #${initial.id}` : undefined}
      footer={
        (editable || cancellable || dayHref) && (
          <>
            {dayHref && (
              <Link
                to={dayHref}
                onClick={onClose}
                className="mr-auto inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-600/10 dark:text-brand-300"
              >
                <CalendarClock className="size-4" aria-hidden="true" />
                View full day
              </Link>
            )}
            {editable && (
              <Button variant="secondary" icon={PencilLine} onClick={() => setEditing(true)}>
                Edit time
              </Button>
            )}
            {cancellable && (
              <Button variant="danger" icon={XCircle} onClick={() => onCancelRecord(record)}>
                Cancel record
              </Button>
            )}
          </>
        )
      }
    >
      {!record && fresh.isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      )}
      {!record && fresh.error && <ErrorBanner error={fresh.error} onRetry={fresh.refetch} title="Could not load this record" />}
      {record && (
        <div className="space-y-4">
          {/* Hero: photo, who, when */}
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgb(23_35_31/0.04)]">
            <div className="relative h-16 bg-sidebar">
              <div
                className="absolute inset-0 opacity-30 dark:opacity-10 [background-image:linear-gradient(var(--color-white)_1px,transparent_1px),linear-gradient(90deg,var(--color-white)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_right,black,transparent)]"
                aria-hidden="true"
              />
              <span className="absolute top-3 right-3 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-white/90 ring-1 ring-white/15">
                #{record.id}
              </span>
            </div>
            <div className="flex gap-4 px-4 pb-4">
              <AttendancePhoto record={record} variant="card" className="relative z-10 -mt-8 w-28 shrink-0 ring-4 ring-surface" />
              <div className="min-w-0 flex-1 pt-3">
                <p className="truncate font-display text-lg leading-tight font-bold text-ink">{employeeName(record) || '—'}</p>
                <p className="font-mono text-xs text-ink-faint">{employeeCode(record)}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <EnumBadge map={ATTENDANCE_TYPE} value={record.attendanceType} />
                  <EnumBadge map={ATTENDANCE_SOURCE} value={record.attendanceSource} dot={false} />
                  <EnumBadge map={RECORD_STATUS} value={record.recordStatus} />
                </div>
                <div className="mt-2">
                  <PhotoMeta record={record} />
                </div>
              </div>
            </div>
          </div>

          {/* Key facts */}
          <div className="grid grid-cols-2 gap-3">
            <Fact
              icon={record.attendanceType === 'CHECK_OUT' ? LogOut : LogIn}
              label={record.attendanceType === 'CHECK_OUT' ? 'Checked out' : 'Checked in'}
              value={formatTime(attendanceTimeOf(record))}
              sub={formatDate(attendanceTimeOf(record), 'EEE, dd MMM yyyy')}
            />
            <Fact
              icon={ScanFace}
              label="Face match"
              value={record.faceSimilarity != null ? formatSimilarity(record.faceSimilarity) : '—'}
              sub={record.faceSimilarity != null ? (record.matchedPose ? `${humanize(record.matchedPose)} pose` : 'Face check-in') : humanize(record.attendanceSource ?? '') || 'No face check'}
            >
              {record.faceSimilarity != null && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                  <div
                    className={cn('h-full rounded-full', record.faceSimilarity >= 0.8 ? 'bg-emerald-500' : record.faceSimilarity >= 0.65 ? 'bg-amber-500' : 'bg-red-500')}
                    style={{ width: `${Math.min(100, Math.max(0, record.faceSimilarity * 100))}%` }}
                  />
                </div>
              )}
            </Fact>
            <Fact icon={Building2} label="Company" value={companyNameOf(record) || '—'} sub={departmentNameOf(record) || undefined} />
            <Fact
              icon={Crosshair}
              label="GPS accuracy"
              value={loc?.accuracy != null ? `± ${Math.round(loc.accuracy)} m` : '—'}
              sub={hasCoords ? 'Location captured' : record.reportedWorkLocation ? record.reportedWorkLocation : 'No GPS for this record'}
            />
          </div>

          {loc?.isMocked && (
            <div className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-400">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              The device reported a mocked (fake) GPS location for this record.
            </div>
          )}

          {isEdited && (
            <Section title="Time edited" icon={PencilLine} tone="amber">
              <p className="mb-3 text-sm text-ink-muted">HR changed this record's time. Working hours use the edited time.</p>
              <KeyValueGrid
                rows={[
                  { label: 'Reason', value: record.reason || '—' },
                  { label: 'Edited at', value: formatDateTime(record.updatedAt) },
                  ...(record.editedByName || record.editedBy || record.updatedBy
                    ? [{ label: 'Edited by', value: nameOf(record.editedByName || record.editedBy || record.updatedBy) }]
                    : []),
                ]}
              />
            </Section>
          )}

          {record.recordStatus === 'CANCELLED' && (
            <Section title="Cancelled" icon={XCircle} tone="red">
              <KeyValueGrid
                rows={[
                  { label: 'Reason', value: record.cancellationReason || '—' },
                  { label: 'Cancelled at', value: formatDateTime(record.cancelledAt) },
                  { label: 'Cancelled by', value: nameOf(record.cancelledByName || record.cancelledBy) },
                ]}
              />
            </Section>
          )}

          {isManual && (
            <Section title="Manual entry" icon={ClipboardPen} tone="violet">
              <KeyValueGrid
                rows={[
                  ...(isEdited ? [] : [{ label: 'Reason', value: record.reason || '—' }]),
                  { label: 'Reported work location', value: record.reportedWorkLocation || '—' },
                  { label: 'Recorded by', value: record.recordedByName || record.recordedBy || '—' },
                ]}
              />
            </Section>
          )}

          {loc && (
            <Section
              title="Location"
              icon={MapPin}
              aside={
                mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                  >
                    Google Maps <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                )
              }
            >
              {hasCoords && (
                <div className="mb-3 overflow-hidden rounded-xl border border-line">
                  <AttendanceMap points={toMapPoints([record])} selectedId={null} showPath={false} className="h-48" />
                </div>
              )}
              <p className="text-sm text-ink">{loc.address || 'No address returned'}</p>
              <KeyValueGrid
                className="mt-3 border-t border-line pt-3"
                rows={[
                  {
                    label: 'Coordinates',
                    value: hasCoords ? (
                      <span className="font-mono text-xs">
                        {Number(loc.latitude).toFixed(6)}, {Number(loc.longitude).toFixed(6)}
                      </span>
                    ) : (
                      '—'
                    ),
                  },
                  { label: 'Location captured', value: formatDateTime(loc.capturedAt) },
                  ...(loc.isMocked != null ? [{ label: 'Mock location', value: loc.isMocked ? 'Yes' : 'No' }] : []),
                ]}
              />
            </Section>
          )}

          {isBiometric && (
            <Section title="Face verification" icon={ScanFace} tone="sky">
              <KeyValueGrid
                rows={[
                  { label: 'Similarity', value: formatSimilarity(record.faceSimilarity) },
                  { label: 'Margin vs next match', value: formatSimilarity(record.faceSimilarityMargin) },
                  { label: 'Matched pose', value: record.matchedPose ? humanize(record.matchedPose) : '—' },
                  ...(record.modelVersion ? [{ label: 'Model version', value: mono(record.modelVersion) }] : []),
                ]}
              />
            </Section>
          )}

          <Section title="Record details" icon={FileText}>
            <KeyValueGrid
              rows={[
                { label: 'Attendance date', value: formatDate(record.attendanceDate ?? attendanceTimeOf(record)) },
                { label: 'Attendance time', value: formatDateTime(attendanceTimeOf(record)) },
                { label: 'Recorded at', value: formatDateTime(record.createdAt) },
                { label: 'Last updated', value: formatDateTime(record.updatedAt) },
                ...(record.recordedByName ? [{ label: 'Recorded by', value: record.recordedByName }] : []),
                ...(record.deviceName || record.deviceId
                  ? [
                      { label: 'Device', value: record.deviceName || '—' },
                      { label: 'Device ID', value: mono(record.deviceId) },
                    ]
                  : []),
                { label: 'Request ID', value: mono(record.requestId) },
              ]}
            />
          </Section>
        </div>
      )}
    </Drawer>
    <EditAttendanceTimeModal record={record} open={editing} onClose={() => setEditing(false)} />
    </>
  );
}
