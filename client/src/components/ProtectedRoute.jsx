import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Optional `roles` prop, for example roles={['ADMIN']}
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="center-text">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/tickets" replace />;

  return children;
}