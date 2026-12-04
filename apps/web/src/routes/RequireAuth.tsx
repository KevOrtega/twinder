import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../api/me';

/** Gate for logged-in routes: no session → landing; incomplete profile → onboarding. */
export function RequireAuth() {
  const { data: me, isPending } = useMe();
  const { pathname } = useLocation();

  if (isPending) return null;
  if (!me) return <Navigate to="/" replace />;
  if (!me.profileComplete && pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}
