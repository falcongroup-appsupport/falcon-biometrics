import { Link } from 'react-router';
import { MapPin, ShieldAlert } from 'lucide-react';
import { EnumBadge } from '@/shared/ui/Badge';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatSimilarity, formatTime, humanize } from '@/shared/utils/format';
import { AttendancePhoto } from './AttendancePhoto';
import {
  attendanceTimeOf,
  companyNameOf,
  departmentNameOf,
  employeeCode,
  employeeIdOf,
  employeeName,
  locationOf,
} from '@/shared/utils/entity';

// Re-exported for existing imports
export { formatSimilarity };

/** Employee with the capture photo (click → full photo) and a link to the employee page */
export const employeeColumn = {
  key: 'employee',
  header: 'Employee',
  className: 'min-w-52',
  cell: (r) => {
    const id = employeeIdOf(r);
    return (
      <div className="flex min-w-0 items-center gap-3">
        <AttendancePhoto record={r} />
        <div className="min-w-0">
          {id ? (
            <Link
              to={`/employees/${id}`}
              onClick={(e) => e.stopPropagation()}
              className="block truncate font-medium text-ink hover:text-brand-600"
            >
              {employeeName(r) || '—'}
            </Link>
          ) : (
            <p className="truncate font-medium text-ink">{employeeName(r) || '—'}</p>
          )}
          <p className="truncate font-mono text-xs text-ink-faint">{employeeCode(r)}</p>
        </div>
      </div>
    );
  },
};

/** Capture photo alone — for tables that are already about one employee (history) */
export const photoColumn = {
  key: 'photo',
  header: <span className="sr-only">Photo</span>,
  className: 'w-12',
  cell: (r) => <AttendancePhoto record={r} />,
};

export const timeColumn = {
  key: 'attendanceTime',
  header: 'Time',
  sortable: true,
  className: 'whitespace-nowrap',
  cell: (r) => (
    <div className="tabular leading-tight">
      <p className="font-medium">{formatTime(attendanceTimeOf(r))}</p>
      <p className="text-xs text-ink-faint">{formatDate(attendanceTimeOf(r))}</p>
    </div>
  ),
};

export const typeColumn = {
  key: 'attendanceType',
  header: 'Type',
  cell: (r) => <EnumBadge map={ATTENDANCE_TYPE} value={r.attendanceType} />,
};

export const sourceColumn = {
  key: 'attendanceSource',
  header: 'Source',
  cell: (r) => <EnumBadge map={ATTENDANCE_SOURCE} value={r.attendanceSource} dot={false} />,
};

export const faceMatchColumn = {
  key: 'faceSimilarity',
  header: 'Face match',
  className: 'whitespace-nowrap',
  cell: (r) =>
    r.faceSimilarity == null ? (
      <span className="text-ink-faint">—</span>
    ) : (
      <div className="tabular leading-tight">
        <p className="font-medium">{formatSimilarity(r.faceSimilarity)}</p>
        <p className="text-xs text-ink-faint">{r.matchedPose ? humanize(r.matchedPose) : ''}</p>
      </div>
    ),
};

export const statusColumn = {
  key: 'recordStatus',
  header: 'Status',
  cell: (r) => <EnumBadge map={RECORD_STATUS} value={r.recordStatus} />,
};

export const orgColumn = {
  key: 'org',
  header: 'Company / Department',
  cell: (r) => (
    <div className="max-w-40 leading-tight">
      <p className="truncate" title={companyNameOf(r)}>
        {companyNameOf(r) || '—'}
      </p>
      <p className="truncate text-xs text-ink-faint">{departmentNameOf(r) || '—'}</p>
    </div>
  ),
};

export const locationColumn = {
  key: 'location',
  header: 'Location',
  cell: (r) => {
    const loc = locationOf(r);
    const address = loc?.address ?? r.reportedWorkLocation;
    return (
      <div className="max-w-40 leading-tight">
        <p className="flex items-center gap-1" title={address ?? undefined}>
          {loc?.isMocked && <ShieldAlert className="size-3.5 shrink-0 text-red-500" aria-label="Mock location detected" />}
          {address ? (
            <>
              <MapPin className="size-3 shrink-0 text-ink-faint" aria-hidden="true" />
              <span className="truncate">{address}</span>
            </>
          ) : (
            '—'
          )}
        </p>
        {(r.deviceName || r.deviceId || loc?.accuracy != null) && (
          <p className="truncate font-mono text-xs text-ink-faint">
            {r.deviceName || r.deviceId || `± ${Math.round(loc.accuracy)} m`}
          </p>
        )}
      </div>
    );
  },
};
