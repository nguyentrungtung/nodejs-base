import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@shared/hooks/useAuth';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { AppShell } from '@widgets/AppShell';
import { usePublicSettings } from '@entities/settings/settings.api';

import { lazy, Suspense, useEffect } from 'react';
import { useProgressStore } from '@shared/hooks/useProgressStore';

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
const SettingsSocialAuthPage = lazy(() => import('@pages/SettingsSocialAuthPage').then(m => ({ default: m.SettingsSocialAuthPage })));
const AuditLogPage = lazy(() => import('@pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })));
const MediaLibraryPage = lazy(() => import('@pages/MediaLibraryPage').then(m => ({ default: m.MediaLibraryPage })));
const NotFoundPage = lazy(() => import('@pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));
const OAuthCallbackPage = lazy(() => import('@pages/OAuthCallbackPage').then(m => ({ default: m.OAuthCallbackPage })));
const CalendarPage = lazy(() => import('@pages/CalendarPage').then(m => ({ default: m.CalendarPage })));
const EmailTemplateListPage = lazy(() => import('@pages/EmailTemplateListPage').then(m => ({ default: m.EmailTemplateListPage })));
const EmailTemplateCategoryListPage = lazy(() => import('@pages/EmailTemplateCategoryListPage').then(m => ({ default: m.EmailTemplateCategoryListPage })));
const EmailTemplateFormPage = lazy(() => import('@pages/EmailTemplateFormPage').then(m => ({ default: m.EmailTemplateFormPage })));

const MaintenancePage = lazy(() => import('@pages/MaintenancePage').then(m => ({ default: m.MaintenancePage })));
const QueueDashboardPage = lazy(() => import('@pages/QueueDashboardPage').then(m => ({ default: m.QueueDashboardPage })));
const QueueDetailPage = lazy(() => import('@pages/QueueDetailPage').then(m => ({ default: m.QueueDetailPage })));
const ScheduledJobsPage = lazy(() => import('@pages/ScheduledJobsPage').then(m => ({ default: m.ScheduledJobsPage })));
const JobReportsPage = lazy(() => import('@pages/JobReportsPage').then(m => ({ default: m.JobReportsPage })));
const WebhookDashboardPage = lazy(() => import('@pages/WebhookDashboardPage').then(m => ({ default: m.WebhookDashboardPage })));
const WebhookDetailPage = lazy(() => import('@pages/WebhookDetailPage').then(m => ({ default: m.WebhookDetailPage })));
const InboundChannelsPage = lazy(() => import('@pages/InboundChannelsPage').then(m => ({ default: m.InboundChannelsPage })));
const IntegrationMarketplacePage = lazy(() => import('@pages/IntegrationMarketplacePage').then(m => ({ default: m.IntegrationMarketplacePage })));
const ReportsPage = lazy(() => import('@pages/ReportsPage').then(m => ({ default: m.ReportsPage })));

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

function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const { permissions } = useAuth();
  const { data: publicSettings, isLoading } = usePublicSettings();
  
  if (isLoading) return <LoadingSpinner className="min-h-screen" />;
  
  const isMaintenanceMode = publicSettings?.['system.maintenance_mode'] === true;
  const hasBypass = permissions?.includes('maintenance.bypass');

  if (isMaintenanceMode && !hasBypass) {
    return <Navigate to="/maintenance" replace />;
  }

  return <>{children}</>;
}

function SuspenseProgress() {
  const startLoading = useProgressStore((state) => state.startLoading);
  const stopLoading = useProgressStore((state) => state.stopLoading);

  useEffect(() => {
    startLoading();
    return () => {
      stopLoading();
    };
  }, [startLoading, stopLoading]);

  return null;
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <>
          <SuspenseProgress />
          <LoadingSpinner className="min-h-screen" />
        </>
      }
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  { path: '/maintenance', element: <PageWrapper><MaintenancePage /></PageWrapper> },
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
        element: (
          <MaintenanceGuard>
            <AppShell />
          </MaintenanceGuard>
        ),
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
          { path: '/settings/social-auth', element: <PageWrapper><SettingsSocialAuthPage /></PageWrapper> },
          { path: '/audit', element: <PageWrapper><AuditLogPage /></PageWrapper> },
          { path: '/media', element: <PageWrapper><MediaLibraryPage /></PageWrapper> },
          { path: '/calendar', element: <PageWrapper><CalendarPage /></PageWrapper> },
          { path: '/email-templates', element: <PageWrapper><EmailTemplateListPage /></PageWrapper> },
          { path: '/email-templates/new', element: <PageWrapper><EmailTemplateFormPage /></PageWrapper> },
          { path: '/email-templates/:id/edit', element: <PageWrapper><EmailTemplateFormPage /></PageWrapper> },
          { path: '/email-template-categories', element: <PageWrapper><EmailTemplateCategoryListPage /></PageWrapper> },
          { path: '/admin/queues', element: <PageWrapper><QueueDashboardPage /></PageWrapper> },
          { path: '/admin/queues/:queueName', element: <PageWrapper><QueueDetailPage /></PageWrapper> },
          { path: '/admin/scheduled-jobs', element: <PageWrapper><ScheduledJobsPage /></PageWrapper> },
          { path: '/admin/reports', element: <PageWrapper><JobReportsPage /></PageWrapper> },
          { path: '/reports', element: <PageWrapper><ReportsPage /></PageWrapper> },
          { path: '/webhooks', element: <PageWrapper><WebhookDashboardPage /></PageWrapper> },
          { path: '/webhooks/:id', element: <PageWrapper><WebhookDetailPage /></PageWrapper> },
          { path: '/webhook-channels', element: <PageWrapper><InboundChannelsPage /></PageWrapper> },
          { path: '/integrations', element: <PageWrapper><IntegrationMarketplacePage /></PageWrapper> },
        ],
      },
    ],
  },
  { path: '*', element: <PageWrapper><NotFoundPage /></PageWrapper> },
]);
