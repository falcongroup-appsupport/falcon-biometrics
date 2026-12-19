/** Enum values from the Falcon Biometrics API spec (section 14) with UI metadata */

export const REGISTRATION_STATUS = {
  PENDING_APPROVAL: { label: 'Pending approval', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
};

export const ATTENDANCE_TYPE = {
  CHECK_IN: { label: 'Check-in', tone: 'info' },
  CHECK_OUT: { label: 'Check-out', tone: 'brand' },
};

export const ATTENDANCE_SOURCE = {
  MOBILE_FACE: { label: 'Mobile face', tone: 'neutral' },
  TABLET_FACE: { label: 'Tablet face', tone: 'neutral' },
  HR_MANUAL: { label: 'HR manual', tone: 'warning' },
};

export const RECORD_STATUS = {
  VALID: { label: 'Valid', tone: 'success' },
  EDITED: { label: 'Edited', tone: 'warning' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

/** VALID and EDITED records both count towards attendance; only CANCELLED is excluded */
export const isCountedRecord = (r) => r?.recordStatus !== 'CANCELLED';

export const FACE_POSES = ['FRONT', 'RIGHT', 'LEFT'];

export const USER_ROLES = ['ADMIN', 'HR', 'EMPLOYEE'];

export const PAGE_SIZE = 10;

export const toOptions = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }));
