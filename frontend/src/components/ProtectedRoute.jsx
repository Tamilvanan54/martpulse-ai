import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner label="Loading MartPulse AI..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto mt-16 bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Restricted Access</h2>
        <p className="text-slate-500 mt-2 text-sm">
          Your role (<span className="font-semibold capitalize">{user.role}</span>) does not have permission to view this section.
        </p>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
