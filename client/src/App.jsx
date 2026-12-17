import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Tickets from './pages/Tickets';
import NewTicket from './pages/NewTicket';
import TicketDetail from './pages/TicketDetail';

import Dashboard from './pages/Dashboard';
import Users from './pages/Users';

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>

        <Route
  path="/dashboard"
  element={<ProtectedRoute roles={['ADMIN']}><Dashboard /></ProtectedRoute>}
/>
<Route
  path="/admin/users"
  element={<ProtectedRoute roles={['ADMIN']}><Users /></ProtectedRoute>}
/>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/tickets" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
        <Route path="/tickets/new" element={<ProtectedRoute><NewTicket /></ProtectedRoute>} />
        <Route path="/tickets/:id" element={<ProtectedRoute><TicketDetail /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/tickets" replace />} />
      </Routes>
    </>
  );
}