export const ROLES = { ADMIN: 'ADMIN', HR: 'HR', EMPLOYEE: 'EMPLOYEE' };

const { ADMIN, HR, EMPLOYEE } = ROLES;

/**
 * Single source of truth for role access in the UI.
 * The backend still enforces permissions — adjust here if its rules differ.
 */
export const ACCESS = {
  dashboard: [ADMIN, HR],
  attendance: [ADMIN, HR],
  // Capture photos — the API spec says HR only; ADMIN is kept here and a 403 is shown as "HR only"
  attendanceImage: [ADMIN, HR],
  manualAttendance: [ADMIN, HR],
  cancelAttendance: [ADMIN, HR],
  editAttendance: [ADMIN, HR],
  employees: [ADMIN, HR],
  approvals: [ADMIN, HR],
  resetBiometrics: [ADMIN, HR],
  organization: [ADMIN, HR],
  organizationWrite: [ADMIN, HR],
  users: [ADMIN],
  system: [ADMIN],
  reports: [ADMIN, HR],
  access: [ADMIN, HR],
  accessWrite: [ADMIN, HR],
  myAttendance: [EMPLOYEE],
};

/** Display names for roles */
export const ROLE_LABELS = { ADMIN: 'Admin', HR: 'HR', EMPLOYEE: 'Employee' };

export const can = (user, permission) => !!user && (ACCESS[permission] ?? []).includes(user.role);

export const homePathFor = (user) => (user?.role === EMPLOYEE ? '/my-attendance' : '/dashboard');
