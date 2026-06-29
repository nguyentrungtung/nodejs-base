import { Request, Response, NextFunction } from 'express';
import * as rbacService from './rbac.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';
import { requireUser } from '@common/utils/request.util';

export async function listRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const query = {
      ...parsePaginationQuery(req),
      search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
    };
    const result = await rbacService.listRoles(query);
    res.json(
      success(result.items, {
        pagination: {
          page: result.page,
          size: result.size,
          total: result.total,
          totalPages: result.totalPages,
        },
      })
    );
  } catch (e) {
    next(e);
  }
}

export async function getRoleById(req: Request, res: Response, next: NextFunction) {
  try {
    const role = await rbacService.getRoleById(req.params.id);
    res.json(success(role));
  } catch (e) {
    next(e);
  }
}

export async function createRole(req: Request, res: Response, next: NextFunction) {
  try {
    const role = await rbacService.createRole(req.body, requireUser(req).sub);
    res.status(201).json(success(role));
  } catch (e) {
    next(e);
  }
}

export async function updateRole(req: Request, res: Response, next: NextFunction) {
  try {
    const role = await rbacService.updateRole(req.params['id']!, req.body, requireUser(req).sub);
    res.json(success(role));
  } catch (e) {
    next(e);
  }
}

export async function deleteRole(req: Request, res: Response, next: NextFunction) {
  try {
    await rbacService.deleteRole(req.params['id']!);
    res.json(success({ message: 'Role deleted' }));
  } catch (e) {
    next(e);
  }
}

export async function listPermissions(req: Request, res: Response, next: NextFunction) {
  try {
    const permissions = await rbacService.listPermissions();
    res.json(success(permissions));
  } catch (e) {
    next(e);
  }
}

export async function assignPermissionsToRole(req: Request, res: Response, next: NextFunction) {
  try {
    await rbacService.assignPermissionsToRole(req.params['id']!, req.body);
    res.json(success({ message: 'Permissions assigned' }));
  } catch (e) {
    next(e);
  }
}

export async function revokePermissionFromRole(req: Request, res: Response, next: NextFunction) {
  try {
    await rbacService.revokePermissionsFromRole(req.params['id']!, req.params['permId']!);
    res.json(success({ message: 'Permission revoked' }));
  } catch (e) {
    next(e);
  }
}

export async function assignRolesToUser(req: Request, res: Response, next: NextFunction) {
  try {
    await rbacService.assignRolesToUser(req.params['userId']!, req.body, requireUser(req).sub);
    res.json(success({ message: 'Roles assigned' }));
  } catch (e) {
    next(e);
  }
}
