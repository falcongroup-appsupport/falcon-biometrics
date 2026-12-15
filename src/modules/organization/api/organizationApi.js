import api from '@/shared/api/axiosInstance';
import { unwrap } from '@/shared/api/apiUtils';

/** Spec §3 — list endpoints accept optional page/size (ignored if the backend doesn't page them) */
export const companiesApi = {
  list: (params) => api.get('/api/companies', { params }).then(unwrap),
  active: (params) => api.get('/api/companies/active', { params }).then(unwrap),
  get: (id) => api.get(`/api/companies/${id}`).then(unwrap),
  search: (keyword, params) => api.get('/api/companies/search', { params: { keyword, ...params } }).then(unwrap),
  create: (payload) => api.post('/api/companies', payload).then(unwrap),
  update: (id, payload) => api.put(`/api/companies/${id}`, payload).then(unwrap),
  setStatus: (id, active) => api.patch(`/api/companies/${id}/status`, null, { params: { active } }).then(unwrap),
  departments: (id, params) => api.get(`/api/companies/${id}/departments`, { params }).then(unwrap),
};

/** Spec §4 */
export const departmentsApi = {
  list: (params) => api.get('/api/departments', { params }).then(unwrap),
  active: (params) => api.get('/api/departments/active', { params }).then(unwrap),
  get: (id) => api.get(`/api/departments/${id}`).then(unwrap),
  search: (keyword, params) => api.get('/api/departments/search', { params: { keyword, ...params } }).then(unwrap),
  create: (payload) => api.post('/api/departments', payload).then(unwrap),
  update: (id, payload) => api.put(`/api/departments/${id}`, payload).then(unwrap),
  setStatus: (id, active) => api.patch(`/api/departments/${id}/status`, null, { params: { active } }).then(unwrap),
};
