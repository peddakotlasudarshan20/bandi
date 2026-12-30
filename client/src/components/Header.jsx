import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';

export default function Header() {
  const { user, ready, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [pathname]);

  const leave = async () => {
    await signOut().catch(() => {});
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link to="/" className="brand" aria-label="Bandi, home">
          <span lang="te" aria-hidden="true">బండి</span>
          <span>Bandi</span>
        </Link>
        <button className="menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="site-nav" className={open ? 'site-nav is-open' : 'site-nav'} aria-label="Main">
          <NavLink to="/trips" end>Find a lorry</NavLink>
          <NavLink to="/compare">Where to sell</NavLink>
          <NavLink to="/prices">Prices</NavLink>
          {ready && user && (
            <>
              <NavLink to="/my-trips">My trips</NavLink>
              {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
              <button className="link-button" onClick={leave}>Sign out</button>
            </>
          )}
          {ready && !user && <NavLink to="/sign-in">Sign in</NavLink>}
        </nav>
      </div>
    </header>
  );
}
