import axios from 'axios';
import { tokenStorage, AUTH_EXPIRED_EVENT } from '@/shared/auth/tokenStorage';

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (baseURL === undefined) {
  console.error('[api] VITE_API_BASE_URL is not set. Copy .env.example to .env and set it.');
}

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const isLogin = error?.config?.url?.includes('/api/auth/login');
    if (status === 401 && !isLogin) {
      tokenStorage.clear();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  },
);

export default api;
