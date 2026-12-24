import { addDays, format, parseISO } from 'date-fns';
import { dayKey, todayISO } from '@/shared/utils/format';

/** Field readers — the access API is new, so accept a few likely spellings */
export const blockName = (b) => b?.name ?? b?.locationName ?? b?.code ?? '';
export const blockCode = (b) => b?.code ?? b?.locationCode ?? '';
export const radiusOf = (x) => x?.radiusM ?? x?.radius ?? x?.radiusMeters ?? null;
export const coordsOf = (x) =>
  x?.latitude != null && x?.longitude != null ? { lat: Number(x.latitude), lng: Number(x.longitude) } : null;
export const deviceName = (d) => d?.name ?? d?.deviceName ?? d?.code ?? '';
export const deviceBlockId = (d) => d?.locationId ?? d?.location?.id ?? null;
export const isEnabled = (x) => x?.active !== false && x?.enabled !== false;

export const ACCESS_MODE_META = {
  DEVICE: { label: 'Devices only', short: 'Device', hint: 'Check in on a paired tablet in this block' },
  GPS: { label: 'GPS only', short: 'GPS', hint: 'Check in on their phone inside the block radius' },
  BOTH: { label: 'Devices + GPS', short: 'Both', hint: 'Either a paired tablet or their phone inside the radius' },
};
export const SHIFT_META = { DAY: { label: 'Day shift' }, NIGHT: { label: 'Night shift' } };

/** Staff ID: the string "employeeId" from the access API (e.g. "FAL-0035"), never the numeric database id */
export const staffIdOf = (x) => {
  const v = x?.staffId ?? x?.employeeNumber ?? x?.staffCode ?? x?.employeeId;
  return v != null && typeof v === 'string' && !/^\d+$/.test(v) ? v : null;
};

/**
 * GET /access/employees/{id} → a stable shape for the form.
 * Tracking settings are carried through untouched, because the PUT replaces everything.
 */
export function normalizePermissions(p = {}) {
  const raw = p.locations ?? p.locationPermissions ?? p.blocks ?? [];
  return {
    divisionId: p.divisionId ?? p.division?.id ?? null,
    shiftType: p.shiftType ?? null,
    staffId: staffIdOf(p),
    locations: raw.map((l) => ({
      locationId: l.locationId ?? l.location?.id ?? l.id,
      locationName: l.locationName ?? l.location?.name ?? l.name ?? null,
      mode: l.mode ?? l.accessMode ?? 'BOTH',
      validFrom: l.validFrom ?? null,
      validUntil: l.validUntil ?? null,
    })),
    deviceIds: (p.deviceIds ?? p.devices?.map((d) => d.id ?? d.deviceId) ?? []).map(Number),
    trackingEnabled: !!p.trackingEnabled,
    trackingIntervalSeconds: p.trackingIntervalSeconds ?? 60,
  };
}

/* ───────────────────────── suspensions ───────────────────────── */

const shift = (key, n) => format(addDays(parseISO(key), n), 'yyyy-MM-dd');

/**
 * One suspension (vacation) with its real last day:
 * resumed early → the day before they came back; otherwise the planned end date.
 */
export function normalizeSuspension(s = {}) {
  const startDate = s.startDate ?? s.fromDate ?? s.from;
  const endDate = s.endDate ?? s.toDate ?? s.to;
  const resumedAt = s.resumedAt ?? s.resumeDate ?? s.actualEndDate ?? null;
  const resumedKey = resumedAt ? dayKey(resumedAt) : null;
  const lastDay = resumedKey && resumedKey <= endDate ? shift(resumedKey, -1) : endDate;
  const today = todayISO();
  const apiStatus = String(s.status ?? '').toUpperCase();
  let status;
  if (apiStatus === 'CANCELLED') status = 'CANCELLED';
  else if (resumedAt || apiStatus === 'RESUMED') status = 'RESUMED';
  else if (today < startDate) status = 'UPCOMING';
  else if (today > endDate) status = 'COMPLETED';
  else status = 'ACTIVE';
  return {
    ...s,
    id: s.id ?? s.suspensionId,
    employeeId: s.employeeId ?? s.employee?.id ?? null,
    startDate,
    endDate,
    lastDay,
    resumedAt,
    resumeReason: s.resumeReason ?? s.resumedReason ?? null,
    reason: s.reason ?? s.suspensionReason ?? '',
    status,
    days: startDate && lastDay && lastDay >= startDate ? Math.round((parseISO(lastDay) - parseISO(startDate)) / 86_400_000) + 1 : 0,
  };
}

export const SUSPENSION_STATUS = {
  ACTIVE: { label: 'On vacation', tone: 'warning' },
  UPCOMING: { label: 'Upcoming', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'neutral' },
  RESUMED: { label: 'Resumed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

/** Is this day inside the suspension (and not cancelled)? */
export const coversDay = (s, day) => s.status !== 'CANCELLED' && s.startDate <= day && day <= s.lastDay;

/** The suspension that covers today, if any */
export const currentSuspension = (list = []) => {
  const today = todayISO();
  return list.find((s) => coversDay(s, today)) ?? null;
};
