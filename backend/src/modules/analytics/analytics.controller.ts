import { Request, Response } from 'express';
import { TimeRangeSchema, ExportReportSchema, AuditActivityQuerySchema } from './analytics.schema';
import { getDashboardCharts, getKPIs, getReport, exportReport, getAuditActivityReport } from './analytics.service';

export const analyticsController = {
  async getDashboardCharts(_req: Request, res: Response): Promise<void> {
    const data = await getDashboardCharts();
    res.status(200).json({ success: true, data });
  },

  async getKPIs(_req: Request, res: Response): Promise<void> {
    const data = await getKPIs();
    res.status(200).json({ success: true, data });
  },

  async getUserActivityReport(req: Request, res: Response): Promise<void> {
    const parsed = TimeRangeSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const data = await getReport('user-activity', parsed.data.from, parsed.data.to);
    res.status(200).json({ success: true, data });
  },

  async getStorageReport(req: Request, res: Response): Promise<void> {
    const parsed = TimeRangeSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const data = await getReport('storage', parsed.data.from, parsed.data.to);
    res.status(200).json({ success: true, data });
  },

  async getNotificationsReport(req: Request, res: Response): Promise<void> {
    const parsed = TimeRangeSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const data = await getReport('notifications', parsed.data.from, parsed.data.to);
    res.status(200).json({ success: true, data });
  },

  async getJobsReport(req: Request, res: Response): Promise<void> {
    const parsed = TimeRangeSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const data = await getReport('jobs', parsed.data.from, parsed.data.to);
    res.status(200).json({ success: true, data });
  },

  async exportReport(req: Request, res: Response): Promise<void> {
    const parsed = ExportReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const { reportType, from: fromStr, to: toStr } = parsed.data;
    const from = new Date(fromStr + 'T00:00:00.000Z');
    const to = new Date(toStr + 'T23:59:59.999Z');
    const buffer = await exportReport(reportType, from, to);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="report-${reportType}-${fromStr}-${toStr}.xlsx"`);
    res.send(buffer);
  },

  async getAuditActivityReport(req: Request, res: Response): Promise<void> {
    const parsed = AuditActivityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message } });
      return;
    }
    const from = new Date(parsed.data.from + 'T00:00:00.000Z');
    const to = new Date(parsed.data.to + 'T23:59:59.999Z');
    const data = await getAuditActivityReport(from, to, parsed.data.action);
    res.status(200).json({ success: true, data });
  },
};
