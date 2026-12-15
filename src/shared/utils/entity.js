/**
 * Field accessors with fallbacks — the API doc shows request bodies but not every
 * response shape, so the UI reads the likely flat or nested variants.
 */

export const isActive = (x) => {
  if (!x) return false;
  if (typeof x.active === 'boolean') return x.active;
  if (typeof x.isActive === 'boolean') return x.isActive;
  if (typeof x.status === 'string') return x.status.toUpperCase() === 'ACTIVE';
  return true;
};

export const employeeName = (x) => x?.fullName ?? x?.employeeName ?? x?.employee?.fullName ?? x?.name ?? '';
export const employeeCode = (x) => x?.employeeCode ?? x?.employee?.employeeCode ?? '';
export const employeeIdOf = (x) => x?.employeeId ?? x?.employee?.id ?? null;

export const companyIdOf = (x) => x?.companyId ?? x?.company?.id ?? null;
export const companyNameOf = (x) => x?.companyName ?? x?.company?.companyName ?? x?.company?.name ?? '';

export const departmentIdOf = (x) => x?.departmentId ?? x?.department?.id ?? null;
export const departmentNameOf = (x) => x?.departmentName ?? x?.department?.departmentName ?? x?.department?.name ?? '';

export const attendanceTimeOf = (r) => r?.attendanceTime ?? r?.recordedAt ?? r?.createdAt ?? null;
export const locationOf = (r) => r?.location ?? (r?.latitude != null ? r : null);
