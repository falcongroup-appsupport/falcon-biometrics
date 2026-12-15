import api from '@/shared/api/axiosInstance';
import { cleanParams, unwrap } from '@/shared/api/apiUtils';

export const attendanceApi = {
  /** HR list — server-side filter, sort and paging (section 10) */
  records: (params) => api.get('/api/attendance/records', { params: cleanParams(params) }).then(unwrap),
  record: (id) => api.get(`/api/attendance/records/${id}`).then(unwrap),
  cancel: (id, reason) => api.patch(`/api/attendance/records/${id}/cancel`, { reason }).then(unwrap),
  manual: (payload) => api.post('/api/attendance/manual', payload).then(unwrap),

  history: (employeeId, { page = 0, size = 10 } = {}) =>
    api.get(`/api/attendance/employees/${employeeId}/history`, { params: { page, size } }).then(unwrap),
  dailySummary: (employeeId, date) =>
    api.get(`/api/attendance/employees/${employeeId}/daily-summary`, { params: { date } }).then(unwrap),
  monthlySummary: (employeeId, month) =>
    api.get(`/api/attendance/employees/${employeeId}/monthly-summary`, { params: { month } }).then(unwrap),

  dashboard: (params) => api.get('/api/attendance/dashboard', { params: cleanParams(params) }).then(unwrap),
};
