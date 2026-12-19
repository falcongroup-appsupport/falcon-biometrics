import { useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, ExternalLink, PencilLine, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { can } from '@/shared/auth/roles';
import { Drawer } from '@/shared/ui/Modal';
import { Button } from '@/shared/ui/Button';
import { EnumBadge } from '@/shared/ui/Badge';
import { KeyValueGrid } from '@/shared/ui/KeyValueGrid';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatDateTime, humanize } from '@/shared/utils/format';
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

const Section = ({ title, children }) => (
  <section>
    <h3 className="mb-3 font-display text-xs font-semibold tracking-wide text-ink-muted uppercase">{title}</h3>
    {children}
  </section>
);

const mono = (v) => (v ? <span className="font-mono text-xs break-all">{v}</span> : '—');

/**
 * Record detail panel. `record` may be a full list row or just { id } (from a ?record= link);
 * either way the latest version is loaded with GET /attendance/records/{id} (10.3).
 * "Edit time" (PATCH /records/{id}/time) is built in for ADMIN/HR — pass canEdit={false} to hide it.
 */
export function AttendanceDetailDrawer({ record: initial, onClose, onCancelRecord, canCancel, canEdit = true, hideDayLink = false }) {
  const { user } = useAuth();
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
      title="Attendance record"
      description={initial ? `#${initial.id}` : undefined}
      footer={
        (editable || cancellable) && (
          <>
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
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}
      {!record && fresh.error && <ErrorBanner error={fresh.error} onRetry={fresh.refetch} title="Could not load this record" />}
      {record && (
        <div className="space-y-6">
          {/* Capture photo + who / what */}
          <div className="flex gap-4">
            <AttendancePhoto record={record} variant="card" className="w-36" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-semibold text-ink">{employeeName(record) || '—'}</p>
              <p className="font-mono text-xs text-ink-faint">{employeeCode(record)}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <EnumBadge map={ATTENDANCE_TYPE} value={record.attendanceType} />
                <EnumBadge map={ATTENDANCE_SOURCE} value={record.attendanceSource} dot={false} />
                <EnumBadge map={RECORD_STATUS} value={record.recordStatus} />
              </div>
              {record.faceSimilarity != null && (
                <p className="mt-3 text-sm text-ink-muted">
                  <span className="tabular font-display text-lg font-semibold text-ink">{formatSimilarity(record.faceSimilarity)}</span> face match
                  {record.matchedPose && <span className="text-ink-faint"> · {humanize(record.matchedPose)}</span>}
                </p>
              )}
              <div className="mt-1">
                <PhotoMeta record={record} />
              </div>
              {dayHref && (
                <Link
                  to={dayHref}
                  onClick={onClose}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand-600/50 hover:text-brand-600"
                >
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  View full day
                </Link>
              )}
            </div>
          </div>

          {loc?.isMocked && (
            <div className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-400">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              The device reported a mocked (fake) GPS location for this record.
            </div>
          )}

          <Section title="Record">
            <KeyValueGrid
              rows={[
                { label: 'Attendance time', value: formatDateTime(attendanceTimeOf(record)) },
                { label: 'Attendance date', value: formatDate(record.attendanceDate) },
                { label: 'Company', value: companyNameOf(record) || '—' },
                { label: 'Department', value: departmentNameOf(record) || '—' },
                { label: 'Recorded at', value: formatDateTime(record.createdAt) },
                { label: 'Last updated', value: formatDateTime(record.updatedAt) },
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

          {isBiometric && (
            <Section title="Face verification">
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

          {isEdited && (
            <Section title="Time edited">
              <div className="mb-3 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-800 dark:text-amber-300">
                <PencilLine className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                HR changed this record's time. Working hours use the edited time.
              </div>
              <KeyValueGrid
                rows={[
                  { label: 'Reason', value: record.reason || '—' },
                  { label: 'Edited at', value: formatDateTime(record.updatedAt) },
                ]}
              />
            </Section>
          )}

          {isManual && (
            <Section title="Manual entry">
              <KeyValueGrid
                rows={[
                  ...(isEdited ? [] : [{ label: 'Reason', value: record.reason || '—' }]),
                  { label: 'Reported work location', value: record.reportedWorkLocation || '—' },
                  { label: 'Recorded by', value: record.recordedByName || record.recordedBy || '—' },
                ]}
              />
            </Section>
          )}

          {record.recordStatus === 'CANCELLED' && (
            <Section title="Cancellation">
              <KeyValueGrid
                rows={[
                  { label: 'Reason', value: record.cancellationReason || '—' },
                  { label: 'Cancelled at', value: formatDateTime(record.cancelledAt) },
                  { label: 'Cancelled by', value: record.cancelledByName || record.cancelledBy || '—' },
                ]}
              />
            </Section>
          )}

          {loc && (
            <Section title="Location">
              {hasCoords && (
                <AttendanceMap points={toMapPoints([record])} selectedId={null} showPath={false} className="mb-4 h-56" />
              )}
              <KeyValueGrid
                columns={1}
                rows={[{ label: 'Address', value: loc.address || '—' }]}
              />
              <KeyValueGrid
                className="mt-4"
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
                  { label: 'GPS accuracy', value: loc.accuracy != null ? `± ${Number(loc.accuracy).toFixed(1)} m` : '—' },
                  { label: 'Location captured', value: formatDateTime(loc.capturedAt) },
                  ...(loc.isMocked != null ? [{ label: 'Mock location', value: loc.isMocked ? 'Yes' : 'No' }] : []),
                ]}
              />
              {mapUrl && (
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  Open in Google Maps <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </Section>
          )}
        </div>
      )}
    </Drawer>
    <EditAttendanceTimeModal record={record} open={editing} onClose={() => setEditing(false)} />
    </>
  );
}
