import { useAuth } from '../context/AuthContext';

export default function Tickets() {
  const { user } = useAuth();

  return (
    <div className="container">
      <h2>Tickets</h2>
      <p>Welcome, {user.name}. You are logged in as <strong>{user.role}</strong>.</p>
      <p className="muted">The ticket list will appear here in the next part.</p>
    </div>
  );
}