import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@shared/hooks/useAuth';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { AppShell } from '@widgets/AppShell';

import { lazy, Suspense } from 'react';

const LoginPage = lazy(() => import('@pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const DashboardPage = lazy(() => import('@pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import('@pages/ProfilePage').then(m => ({ default: m.ProfilePage })));
const UsersPage = lazy(() => import('@pages/UsersPage').then(m => ({ default: m.UsersPage })));
const CreateUserPage = lazy(() => import('@pages/CreateUserPage').then(m => ({ default: m.CreateUserPage })));
const EditUserPage = lazy(() => import('@pages/EditUserPage').then(m => ({ default: m.EditUserPage })));
const RolesPage = lazy(() => import('@pages/RolesPage').then(m => ({ default: m.RolesPage })));
const CreateRolePage = lazy(() => import('@pages/CreateRolePage').then(m => ({ default: m.CreateRolePage })));
const EditRolePage = lazy(() => import('@pages/EditRolePage').then(m => ({ default: m.EditRolePage })));
const SettingsSystemPage = lazy(() => import('@pages/SettingsSystemPage').then(m => ({ default: m.SettingsSystemPage })));
const SettingsEmailPage = lazy(() => import('@pages/SettingsEmailPage').then(m => ({ default: m.SettingsEmailPage })));
const SettingsNotificationsPage = lazy(() => import('@pages/SettingsNotificationsPage').then(m => ({ default: m.SettingsNotificationsPage })));
const SettingsStoragePage = lazy(() => import('@pages/SettingsStoragePage').then(m => ({ default: m.SettingsStoragePage })));
const SettingsPage = lazy(() => import('@pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const AuditLogPage = lazy(() => import('@pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })));
const MediaLibraryPage = lazy(() => import('@pages/MediaLibraryPage').then(m => ({ default: m.MediaLibraryPage })));
const NotFoundPage = lazy(() => import('@pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));
const OAuthCallbackPage = lazy(() => import('@pages/OAuthCallbackPage').then(m => ({ default: m.OAuthCallbackPage })));

function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingSpinner className="min-h-screen" />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function PublicRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingSpinner className="min-h-screen" />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <Outlet />;
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<LoadingSpinner className="min-h-screen" />}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  {
    element: <PublicRoute />,
    children: [
      { path: '/login', element: <PageWrapper><LoginPage /></PageWrapper> },
      { path: '/register', element: <PageWrapper><RegisterPage /></PageWrapper> },
      { path: '/auth/callback', element: <PageWrapper><OAuthCallbackPage /></PageWrapper> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <PageWrapper><DashboardPage /></PageWrapper> },
          { path: '/profile', element: <PageWrapper><ProfilePage /></PageWrapper> },
          { path: '/users', element: <PageWrapper><UsersPage /></PageWrapper> },
          { path: '/users/new', element: <PageWrapper><CreateUserPage /></PageWrapper> },
          { path: '/users/:id', element: <PageWrapper><EditUserPage /></PageWrapper> },
          { path: '/roles', element: <PageWrapper><RolesPage /></PageWrapper> },
          { path: '/roles/new', element: <PageWrapper><CreateRolePage /></PageWrapper> },
          { path: '/roles/:id', element: <PageWrapper><EditRolePage /></PageWrapper> },
          { path: '/settings', element: <Navigate to="/settings/system" replace /> },
          { path: '/settings/system', element: <PageWrapper><SettingsSystemPage /></PageWrapper> },
          { path: '/settings/email', element: <PageWrapper><SettingsEmailPage /></PageWrapper> },
          { path: '/settings/notifications', element: <PageWrapper><SettingsNotificationsPage /></PageWrapper> },
          { path: '/settings/storage', element: <PageWrapper><SettingsStoragePage /></PageWrapper> },
          { path: '/audit', element: <PageWrapper><AuditLogPage /></PageWrapper> },
          { path: '/media', element: <PageWrapper><MediaLibraryPage /></PageWrapper> },
        ],
      },
    ],
  },
  { path: '*', element: <PageWrapper><NotFoundPage /></PageWrapper> },
]);
