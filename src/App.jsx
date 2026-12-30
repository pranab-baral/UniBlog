import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Notes from './pages/Notes.jsx';
import Saved from './pages/Saved.jsx';
import Settings from './pages/Settings.jsx';
import Admin from './pages/Admin.jsx';
import PostApprovals from './pages/PostApprovals.jsx';
import MyPosts from './pages/MyPosts.jsx';
import RoleManagement from './pages/RoleManagement.jsx';

const Analytics = lazy(() => import('./pages/Analytics.tsx'));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="/home" element={<Home />} />
      <Route
        path="/my-posts"
        element={
          <ProtectedRoute allowedRoles={['contributor', 'subadmin', 'admin']}>
            <MyPosts />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notes"
        element={
          <ProtectedRoute allowedRoles={['contributor', 'subadmin', 'admin']}>
            <Notes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/saved"
        element={
          <ProtectedRoute allowedRoles={['contributor', 'subadmin', 'admin']}>
            <Saved />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute allowedRoles={['contributor', 'subadmin', 'admin', 'visitor']}>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin', 'subadmin']}>
            <Admin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/approvals"
        element={
          <ProtectedRoute allowedRoles={['admin', 'subadmin']}>
            <PostApprovals />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <ProtectedRoute allowedRoles={['admin', 'subadmin']}>
            <Suspense fallback={null}>
              <Analytics />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/roles"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <RoleManagement />
          </ProtectedRoute>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
