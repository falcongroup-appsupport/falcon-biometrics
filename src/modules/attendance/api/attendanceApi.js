import api from '@/shared/api/axiosInstance';
import { cleanParams, unwrap } from '@/shared/api/apiUtils';

export const attendanceApi = {
  /** HR list — server-side filter, sort and paging (section 10) */
  records: (params) => api.get('/api/attendance/records', { params: cleanParams(params) }).then(unwrap),
  record: (id) => api.get(`/api/attendance/records/${id}`).then(unwrap),
  cancel: (id, reason) => api.patch(`/api/attendance/records/${id}/cancel`, { reason }).then(unwrap),
  /** PATCH /records/{id}/time — { attendanceTime (ISO with offset), reason } → record becomes EDITED */
  editTime: (id, payload) => api.patch(`/api/attendance/records/${id}/time`, payload).then(unwrap),
  manual: (payload) => api.post('/api/attendance/manual', payload).then(unwrap),

  history: (employeeId, { page = 0, size = 10 } = {}) =>
    api.get(`/api/attendance/employees/${employeeId}/history`, { params: { page, size } }).then(unwrap),
  dailySummary: (employeeId, date) =>
    api.get(`/api/attendance/employees/${employeeId}/daily-summary`, { params: { date } }).then(unwrap),
  monthlySummary: (employeeId, month) =>
    api.get(`/api/attendance/employees/${employeeId}/monthly-summary`, { params: { month } }).then(unwrap),

  /** GET /records/{id}/image/status — whether a capture photo exists (HR only) */
  imageStatus: (id) => api.get(`/api/attendance/records/${id}/image/status`).then(unwrap),

  /**
   * GET /records/{id}/image — the capture photo as a Blob (JPEG, ≤ 20 KB, 512×512; HR only).
   * Needs the Bearer token, so it's fetched through axios rather than an <img src>.
   * `path` is the record's imageUrl when the API provides one.
   */
  image: async (id, path) => {
    const res = await api.get(path || `/api/attendance/records/${id}/image`, {
      responseType: 'blob',
      headers: { Accept: 'image/jpeg' },
    });
    const blob = res.data;
    // A JSON body here means the server sent an error envelope instead of an image
    if (!blob?.type?.startsWith('image/')) {
      let message = 'Photo is not available';
      try {
        message = JSON.parse(await blob.text())?.message || message;
      } catch {
        /* not JSON */
      }
      const err = new Error(message);
      err.response = { status: 404, data: { message } };
      throw err;
    }
    return blob;
  },

  dashboard: (params) => api.get('/api/attendance/dashboard', { params: cleanParams(params) }).then(unwrap),
};
