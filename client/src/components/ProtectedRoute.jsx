import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-note">Loading your account…</p>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
