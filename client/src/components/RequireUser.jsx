import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Loading } from './Status.jsx';

export default function RequireUser({ children }) {
  const { user, ready } = useAuth();
  const { pathname, search } = useLocation();
  if (!ready) return <Loading what="your account" />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: pathname + search }} />;
  return children;
}
