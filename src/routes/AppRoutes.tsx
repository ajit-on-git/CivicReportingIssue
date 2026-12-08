import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';

import { CitizenDashboard } from '../pages/citizen/CitizenDashboard';
import { ReportIssuePage } from '../pages/citizen/ReportIssuePage';
import { MyComplaintsPage } from '../pages/citizen/MyComplaintsPage';
import { ComplaintTrackPage } from '../pages/citizen/ComplaintTrackPage';
import { CitizenProfilePage } from '../pages/citizen/CitizenProfilePage';

import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { AdminComplaintsPage } from '../pages/admin/AdminComplaintsPage';
import { AdminMapPage } from '../pages/admin/AdminMapPage';
import { AdminDepartmentsPage } from '../pages/admin/AdminDepartmentsPage';
import { AdminWorkersPage } from '../pages/admin/AdminWorkersPage';
import { AdminAnalyticsPage } from '../pages/admin/AdminAnalyticsPage';
import { AdminFeedbackPage } from '../pages/admin/AdminFeedbackPage';

import { WorkerDashboard } from '../pages/worker/WorkerDashboard';
import { WorkerTaskDetailPage } from '../pages/worker/WorkerTaskDetailPage';
import { WorkerHistoryPage } from '../pages/worker/WorkerHistoryPage';

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Citizen Routes */}
        <Route
          path="/citizen"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <CitizenDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citizen/report"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <ReportIssuePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citizen/complaints"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <MyComplaintsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citizen/complaints/:id"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <ComplaintTrackPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citizen/profile"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <CitizenProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/complaints"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminComplaintsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/map"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminMapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDepartmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/workers"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminWorkersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminAnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/feedback"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminFeedbackPage />
            </ProtectedRoute>
          }
        />

        {/* Field Worker Routes */}
        <Route
          path="/worker"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <WorkerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/worker/tasks/:id"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <WorkerTaskDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/worker/history"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <WorkerHistoryPage />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
