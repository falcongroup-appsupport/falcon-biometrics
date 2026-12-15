import { Link } from 'react-router';
import { MapPin, ShieldAlert } from 'lucide-react';
import { EnumBadge } from '@/shared/ui/Badge';
import { PersonCell } from '@/shared/ui/Avatar';
import { ATTENDANCE_SOURCE, ATTENDANCE_TYPE, RECORD_STATUS } from '@/shared/utils/enums';
import { formatDate, formatTime, humanize } from '@/shared/utils/format';
import {
  attendanceTimeOf,
  companyNameOf,
  departmentNameOf,
  employeeCode,
  employeeIdOf,
  employeeName,
  locationOf,
} from '@/shared/utils/entity';

export const formatSimilarity = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : `${(Number(v) * 100).toFixed(1)}%`);

export const employeeColumn = {
  key: 'employee',
  header: 'Employee',
  cell: (r) => {
    const id = employeeIdOf(r);
    const cell = <PersonCell name={employeeName(r)} sub={employeeCode(r)} />;
    return id ? (
      <Link to={`/employees/${id}`} onClick={(e) => e.stopPropagation()} className="hover:[&_p:first-child]:text-brand-600">
        {cell}
      </Link>
    ) : (
      cell
    );
  },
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
    <div className="max-w-44 leading-tight">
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
      <div className="max-w-48 leading-tight">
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
