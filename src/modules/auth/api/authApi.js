import api from '@/shared/api/axiosInstance';
import { unwrap } from '@/shared/api/apiUtils';

export const authApi = {
  login: (payload) => api.post('/api/auth/login', payload).then(unwrap),
  me: () => api.get('/api/auth/me').then(unwrap),
  health: () => api.get('/api/health', { timeout: 8000 }).then(unwrap),
};
