import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext';
import { can, homePathFor } from './roles';
import { FullPageLoader } from '@/shared/ui/Spinner';
import { NoAccess } from './NoAccess';

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullPageLoader label="Restoring session…" />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { status, user } = useAuth();
  if (status === 'checking') return <FullPageLoader label="Restoring session…" />;
  if (status === 'authenticated') return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

/** Pages the role can't open stay reachable from the sidebar, but show a blurred "No access" screen */
export function RequirePermission({ permission }) {
  const { user } = useAuth();
  if (!can(user, permission)) return <NoAccess permission={permission} />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homePathFor(user)} replace />;
}
