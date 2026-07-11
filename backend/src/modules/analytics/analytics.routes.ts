import { Router } from 'express';
import { authMiddleware } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/require-permission.middleware';
import { analyticsController } from './analytics.controller';

export const analyticsRouter = Router();

const canView = [authMiddleware, requirePermission('analytics.view')];

analyticsRouter.get('/dashboard', ...canView, analyticsController.getDashboardCharts);
analyticsRouter.get('/kpis', ...canView, analyticsController.getKPIs);
analyticsRouter.get('/reports/user-activity', ...canView, analyticsController.getUserActivityReport);
analyticsRouter.get('/reports/storage', ...canView, analyticsController.getStorageReport);
analyticsRouter.get('/reports/notifications', ...canView, analyticsController.getNotificationsReport);
analyticsRouter.get('/reports/jobs', ...canView, analyticsController.getJobsReport);
analyticsRouter.get('/reports/audit-activity', ...canView, analyticsController.getAuditActivityReport);
analyticsRouter.post('/reports/export', [authMiddleware, requirePermission('analytics.export')], analyticsController.exportReport);
