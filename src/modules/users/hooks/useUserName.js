import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/auth/AuthContext';
import { fetchAllPages } from '@/shared/api/apiUtils';
import { usersApi } from '../api/usersApi';

const isId = (v) => typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim()));

/**
 * Turns user ids from the API (approvedBy: 2, cancelledBy: 5 …) into names.
 * Uses the same ['users'] cache as the Users page. Admins and HR try GET /api/users;
 * if the server refuses (403) the signed-in user is still recognised, and anyone else shows as "User #id".
 */
export function useUserName() {
  const { user } = useAuth();
  const allowed = user?.role === 'ADMIN' || user?.role === 'HR';
  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => fetchAllPages(usersApi.list),
    enabled: allowed,
    staleTime: 10 * 60_000,
    retry: false,
  });

  const byId = useMemo(() => {
    const map = new Map(users.map((u) => [String(u.id), u.fullName || u.username]));
    if (user?.id != null) map.set(String(user.id), user.fullName || user.username);
    return map;
  }, [users, user]);

  /** Name for an id; a name or an empty value comes back as it is */
  return useCallback(
    (value, { fallback = '—' } = {}) => {
      if (value == null || value === '') return fallback;
      if (typeof value === 'object') return value.fullName || value.username || value.name || fallback;
      if (!isId(value)) return String(value);
      return byId.get(String(value).trim()) ?? `User #${value}`;
    },
    [byId],
  );
}

/** Fields in API objects that hold a user id */
export const USER_ID_FIELDS = ['approvedBy', 'reviewedBy', 'rejectedBy', 'cancelledBy', 'createdBy', 'updatedBy', 'editedBy', 'markedBy'];
