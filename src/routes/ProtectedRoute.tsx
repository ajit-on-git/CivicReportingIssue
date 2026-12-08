import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

export function getHomePathForRole(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'worker') return '/worker';
  return '/citizen';
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="space-y-3 text-center">
          <div className="h-8 w-8 border-2 border-[#0F2544] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
