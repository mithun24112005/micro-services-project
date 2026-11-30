import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Spinner } from '../components/States';

export default function ProtectedRoute() {
  const location = useLocation();
  const { accessToken, isBootstrapping } = useAuthStore();
  if (isBootstrapping) return <div className="screen-center"><Spinner label="Restoring your session" /></div>;
  return accessToken ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
