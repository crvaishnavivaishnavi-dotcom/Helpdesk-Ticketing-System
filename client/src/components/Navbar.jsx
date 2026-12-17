import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }) => (isActive ? 'active' : '');

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="nav-left">
        <Link to="/tickets" className="brand">Helpdesk</Link>
        {user && <NavLink to="/tickets" className={linkClass}>Tickets</NavLink>}
        {user?.role === 'ADMIN' && (
          <>
            <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
            <NavLink to="/admin/users" className={linkClass}>Users</NavLink>
          </>
        )}
      </div>
      <div className="nav-right">
        {user ? (
          <>
            <span className="user-info">
              {user.name} <span className="badge">{user.role}</span>
            </span>
            <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}