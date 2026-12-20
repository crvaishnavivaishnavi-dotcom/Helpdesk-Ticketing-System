import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const icons = {
  tickets: 'M4 6h16M4 12h16M4 18h10',
  plus: 'M12 5v14M5 12h14',
  dashboard: 'M4 4h6v7H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 15h6v5H4z',
  users:
    'M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 19v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  logout: 'M10 5H5v14h5M15 8l4 4-4 4M19 12H9',
};

function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}

const navClass = ({ isActive }) => `side-link${isActive ? ' active' : ''}`;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // "Tickets" stays highlighted on ticket detail pages, but not on the create page
  const ticketsActive = pathname.startsWith('/tickets') && pathname !== '/tickets/new';
  const roleLabel = user.role.charAt(0) + user.role.slice(1).toLowerCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="wordmark">
          <span className="mark" />
          Helpdesk
        </div>

        <nav className="side-nav">
          <Link to="/tickets" className={`side-link${ticketsActive ? ' active' : ''}`}>
            <Icon name="tickets" />
            Tickets
          </Link>
          <NavLink to="/tickets/new" className={navClass}>
            <Icon name="plus" />
            New ticket
          </NavLink>
          {user.role === 'ADMIN' && (
            <>
              <NavLink to="/dashboard" className={navClass}>
                <Icon name="dashboard" />
                Dashboard
              </NavLink>
              <NavLink to="/admin/users" className={navClass}>
                <Icon name="users" />
                Users
              </NavLink>
            </>
          )}
        </nav>

        <div className="side-user">
          <div className="avatar">{user.name.charAt(0).toUpperCase()}</div>
          <div className="who">
            <strong>{user.name}</strong>
            <span>{roleLabel}</span>
          </div>
          <button className="icon-btn" onClick={handleLogout} aria-label="Log out" title="Log out">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}