import { Request, Response, NextFunction } from 'express';
import * as auditService from './audit.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';

export async function queryLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const pagination = parsePaginationQuery(req);
    const filters = {
      actorId: req.query['actorId'] as string | undefined,
      entityType: req.query['entityType'] as string | undefined,
      entityId: req.query['entityId'] as string | undefined,
      action: req.query['action'] as string | undefined,
      from: req.query['from'] as string | undefined,
      to: req.query['to'] as string | undefined,
    };
    const result = await auditService.queryLogs(filters, pagination);
    res.json(success(result.items, { pagination: result }));
  } catch (e) {
    next(e);
  }
}
