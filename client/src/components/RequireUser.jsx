import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Loading } from './Status.jsx';

export default function RequireUser({ admin = false, children }) {
  const { user, ready } = useAuth();
  const { pathname, search } = useLocation();
  if (!ready) return <Loading what="your account" />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: pathname + search }} />;
  // This only hides the page. The server checks the role again on every admin request.
  if (admin && user.role !== 'admin') {
    return (
      <div className="wrap page">
        <h1>This page is for admins</h1>
        <p>You are signed in as {user.name}, who is not an admin.</p>
        <Link className="button" to="/trips">Find a lorry</Link>
      </div>
    );
  }
  return children;
}
