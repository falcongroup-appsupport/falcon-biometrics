import { toPage } from '@/shared/api/apiUtils';

/**
 * Backend shape (GET /api/attendance/records):
 * { attendance: { id, employeeName, attendanceTime, latitude, locationAddress, gpsAccuracy, faceSimilarity, … },
 *   manualReason, reportedWorkLocation, locationCapturedAt, updatedAt, cancelledBy, cancelledAt, cancellationReason }
 *
 * Flattened into one record with a `location` object so every component reads the same fields.
 * Already-flat items pass through unchanged.
 */
export const normalizeAttendance = (item) => {
  if (!item || typeof item !== 'object') return item;

  const { attendance, ...meta } = item;
  const base = attendance && typeof attendance === 'object' ? { ...meta, ...attendance } : { ...item };

  const hasLocation = base.latitude != null || base.longitude != null || !!base.locationAddress;

  return {
    ...base,
    reason: base.manualReason ?? base.reason ?? null,
    location:
      base.location ??
      (hasLocation
        ? {
            latitude: base.latitude,
            longitude: base.longitude,
            accuracy: base.gpsAccuracy ?? base.accuracy,
            address: base.locationAddress,
            capturedAt: base.locationCapturedAt,
            isMocked: base.isMocked,
          }
        : null),
  };
};

/** toPage + normalisation of every row */
export const toAttendancePage = (data, opts) => {
  const page = toPage(data, opts);
  return { ...page, items: page.items.map(normalizeAttendance) };
};
