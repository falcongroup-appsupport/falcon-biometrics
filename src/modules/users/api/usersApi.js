import api from '@/shared/api/axiosInstance';
import { unwrap } from '@/shared/api/apiUtils';

export const usersApi = {
  list: (params) => api.get('/api/users', { params }).then(unwrap),
  create: (payload) => api.post('/api/users', payload).then(unwrap),
};
