import api from '@/shared/api/axiosInstance';
import { unwrap } from '@/shared/api/apiUtils';

export const companiesApi = {
  list: () => api.get('/api/companies').then(unwrap),
  active: () => api.get('/api/companies/active').then(unwrap),
  get: (id) => api.get(`/api/companies/${id}`).then(unwrap),
  search: (keyword) => api.get('/api/companies/search', { params: { keyword } }).then(unwrap),
  create: (payload) => api.post('/api/companies', payload).then(unwrap),
  update: (id, payload) => api.put(`/api/companies/${id}`, payload).then(unwrap),
  setStatus: (id, active) => api.patch(`/api/companies/${id}/status`, null, { params: { active } }).then(unwrap),
  departments: (id) => api.get(`/api/companies/${id}/departments`).then(unwrap),
};

export const departmentsApi = {
  list: () => api.get('/api/departments').then(unwrap),
  active: () => api.get('/api/departments/active').then(unwrap),
  get: (id) => api.get(`/api/departments/${id}`).then(unwrap),
  search: (keyword) => api.get('/api/departments/search', { params: { keyword } }).then(unwrap),
  create: (payload) => api.post('/api/departments', payload).then(unwrap),
  update: (id, payload) => api.put(`/api/departments/${id}`, payload).then(unwrap),
  setStatus: (id, active) => api.patch(`/api/departments/${id}/status`, null, { params: { active } }).then(unwrap),
};
