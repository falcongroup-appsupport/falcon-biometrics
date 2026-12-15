import api from '@/shared/api/axiosInstance';
import { unwrap } from '@/shared/api/apiUtils';

export const employeesApi = {
  list: (params) => api.get('/api/employees', { params }).then(unwrap),
  get: (id) => api.get(`/api/employees/${id}`).then(unwrap),
  byCode: (code) => api.get(`/api/employees/code/${encodeURIComponent(code)}`).then(unwrap),
  pending: (params) => api.get('/api/employees/pending', { params }).then(unwrap),
  approved: (params) => api.get('/api/employees/approved', { params }).then(unwrap),
  byStatus: (status, params) => api.get('/api/employees/status', { params: { status, ...params } }).then(unwrap),
  byCompany: (companyId, params) => api.get(`/api/employees/company/${companyId}`, { params }).then(unwrap),
  byDepartment: (departmentId, params) => api.get(`/api/employees/department/${departmentId}`, { params }).then(unwrap),
  search: (keyword, params) => api.get('/api/employees/search', { params: { keyword, ...params } }).then(unwrap),
  byRegistration: (registrationId) => api.get(`/api/employees/registration/${registrationId}`).then(unwrap),

  approve: (id, payload) => api.patch(`/api/employees/${id}/approve`, payload).then(unwrap),
  reject: (id, rejectionReason) => api.patch(`/api/employees/${id}/reject`, { rejectionReason }).then(unwrap),
  approvalDetails: (id) => api.get(`/api/employees/${id}/approval-details`).then(unwrap),
};

export const biometricsApi = {
  status: (employeeId) => api.get(`/api/biometrics/employees/${employeeId}/status`).then(unwrap),
  reset: (employeeId, reason) =>
    api.post(`/api/biometrics/employees/${employeeId}/reset`, { reason, confirmed: true }).then(unwrap),
};
