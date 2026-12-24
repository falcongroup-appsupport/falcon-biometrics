import api from '@/shared/api/axiosInstance';
import { cleanParams, unwrap } from '@/shared/api/apiUtils';

/**
 * Attendance access control — blocks (divisions), devices, per-employee permissions,
 * individual GPS locations, vacations / suspensions and live location tracking.
 * Base path: /api/attendance/access
 */
const BASE = '/api/attendance/access';

export const ACCESS_MODES = ['DEVICE', 'GPS', 'BOTH']; // registered devices only · GPS only · either
export const SHIFT_TYPES = ['DAY', 'NIGHT']; // or null — shift rules are not enforced yet
export const TRACKING_INTERVALS = [60, 120, 300]; // seconds

export const accessApi = {
  /* Blocks / divisions — "divisionId" on an employee is a block id */
  locations: (params) => api.get(`${BASE}/locations`, { params: cleanParams(params) }).then(unwrap),
  createLocation: (payload) => api.post(`${BASE}/locations`, payload).then(unwrap), // { code, name, latitude, longitude, radiusM, active }
  updateLocation: (id, payload) => api.put(`${BASE}/locations/${id}`, payload).then(unwrap), // active: false disables
  assignEmployeesToLocation: (id, payload) => api.post(`${BASE}/locations/${id}/employees`, payload).then(unwrap), // { employeeIds, mode, validFrom, validUntil }

  /* Employee attendance profile (staff ID, block, shift) */
  updateProfile: (employeeId, payload) => api.patch(`${BASE}/employees/${employeeId}/profile`, payload).then(unwrap), // { employeeId: 'FAL-0035', divisionId, shiftType }

  /* Employee permissions — PUT replaces all shared block + device assignments (individual GPS locations stay) */
  permissions: (employeeId) => api.get(`${BASE}/employees/${employeeId}`).then(unwrap),
  updatePermissions: (employeeId, payload) => api.put(`${BASE}/employees/${employeeId}`, payload).then(unwrap), // { locations[], deviceIds[], trackingEnabled, trackingIntervalSeconds }

  /* Individual GPS locations for one employee */
  directLocations: (employeeId) => api.get(`${BASE}/employees/${employeeId}/direct-locations`).then(unwrap),
  createDirectLocation: (employeeId, payload) => api.post(`${BASE}/employees/${employeeId}/direct-locations`, payload).then(unwrap),
  updateDirectLocation: (employeeId, id, payload) => api.put(`${BASE}/employees/${employeeId}/direct-locations/${id}`, payload).then(unwrap),
  disableDirectLocation: (employeeId, id) => api.delete(`${BASE}/employees/${employeeId}/direct-locations/${id}`).then(unwrap), // soft disable

  /* Devices (tablets) */
  devices: (params) => api.get(`${BASE}/devices`, { params: cleanParams(params) }).then(unwrap),
  createDevice: (payload) => api.post(`${BASE}/devices`, payload).then(unwrap), // { code, name, locationId, active }
  updateDevice: (id, payload) => api.put(`${BASE}/devices/${id}`, payload).then(unwrap), // active: false disables
  activationCode: (id) => api.post(`${BASE}/devices/${id}/activation`).then(unwrap), // → { deviceId, activationCode, expiresAt } · 10 min, single use

  /* Vacation / attendance suspension */
  suspensions: (employeeId, params) => api.get(`${BASE}/employees/${employeeId}/suspensions`, { params: cleanParams(params) }).then(unwrap), // { from, to }
  suspend: (employeeId, payload) => api.post(`${BASE}/employees/${employeeId}/suspensions`, payload).then(unwrap), // { startDate, endDate, reason }
  resume: (employeeId, suspensionId, reason) => api.patch(`${BASE}/employees/${employeeId}/suspensions/${suspensionId}/resume`, { reason }).then(unwrap),
  suspensionReport: (params) => api.get(`${BASE}/suspensions/report`, { params }).then(unwrap), // { from, to, employeeId? }
  suspensionPrint: (params) => api.get(`${BASE}/suspensions/print`, { params, responseType: 'text', headers: { Accept: 'text/html' } }).then((r) => r.data), // printable HTML

  /* Location tracking (HR side — the mobile app sends the points) */
  latestLocations: () => api.get(`${BASE}/tracking/latest`).then(unwrap),
  trackingHistory: (employeeId, params) => api.get(`${BASE}/tracking/employees/${employeeId}/history`, { params }).then(unwrap), // { from, to } ISO date-times
};
