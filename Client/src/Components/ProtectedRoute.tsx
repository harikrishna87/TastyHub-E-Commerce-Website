import React, { useContext, useEffect, useRef } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { HomeSkeleton } from './Skeletons/PageSkeletons';


interface ProtectedRouteProps {
  allowedRoles?: ('user' | 'admin' | 'delivery_executive')[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const messageApi = {
    error: (opts: any) => (window as any).showToast?.('error', 'Access Denied', typeof opts === 'string' ? opts : opts.content || ''),
  };
  const auth = useContext(AuthContext);

  if (!auth) {
    return null;
  }

  const { isAuthenticated, isLoading, user } = auth;
  const wasAuthenticatedRef = useRef(isAuthenticated);

  if (isAuthenticated && !wasAuthenticatedRef.current) {
    wasAuthenticatedRef.current = true;
  }

  useEffect(() => {
    if (!isLoading) {
      const logoutIntentional = localStorage.getItem('logout_intentional') === 'true';
      if (logoutIntentional) {
        setTimeout(() => {
          localStorage.removeItem('logout_intentional');
        }, 100);
        return;
      }

      if (!isAuthenticated && !wasAuthenticatedRef.current) {
        messageApi.error({
          content: "You need to login to access this feature",
        });
      } else if (isAuthenticated && allowedRoles && user && !allowedRoles.includes(user.role)) {
        messageApi.error({
          content: "You do not have permission to access this page",
        });
      }
    }
  }, [isAuthenticated, isLoading, user, allowedRoles]);

  if (isLoading) {
    return <HomeSkeleton />;
  }

  if (!isAuthenticated) {
    const loginPath = allowedRoles?.includes('delivery_executive')
      ? '/delivery/auth'
      : allowedRoles?.includes('admin')
      ? '/admin/auth'
      : '/user/auth';
    return <Navigate to={loginPath} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;