import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/modules/auth/api/authApi';
import { tokenStorage, AUTH_EXPIRED_EVENT } from './tokenStorage';
import { clearPersistentState } from '@/shared/hooks/usePersistentState';

const AuthContext = createContext(null);

const normaliseUser = (raw) => (raw?.user ? raw.user : raw) ?? null;

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStorage.get() ? 'checking' : 'anonymous'));

  const logout = useCallback(() => {
    tokenStorage.clear();
    clearPersistentState(); // saved page filters belong to this user
    setUser(null);
    setStatus('anonymous');
    queryClient.clear();
  }, [queryClient]);

  // Restore session from the stored token
  useEffect(() => {
    if (status !== 'checking') return;
    let active = true;
    authApi
      .me()
      .then((me) => {
        if (!active) return;
        setUser(normaliseUser(me));
        setStatus('authenticated');
      })
      .catch(() => active && logout());
    return () => {
      active = false;
    };
  }, [status, logout]);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [logout]);

  const login = useCallback(async ({ username, password }) => {
    const res = await authApi.login({ username, password });
    const token = res?.accessToken ?? res?.token;
    if (!token) throw new Error('Login response did not include an access token.');
    tokenStorage.set(token);
    const nextUser = normaliseUser(res?.user) ?? normaliseUser(await authApi.me());
    setUser(nextUser);
    setStatus('authenticated');
    return nextUser;
  }, []);

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
