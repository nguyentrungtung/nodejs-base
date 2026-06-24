import { Request, Response, NextFunction } from 'express';
import * as userService from './user.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';

export async function getMyProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await userService.getMyProfile(req.user!.sub);
    res.json(success(profile));
  } catch (e) {
    next(e);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await userService.updateProfile(req.user!.sub, req.body);
    res.json(success(profile));
  } catch (e) {
    next(e);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.changePassword(req.user!.sub, req.body);
    res.json(success({ message: 'Password changed successfully' }));
  } catch (e) {
    next(e);
  }
}

export async function getMySessions(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await userService.getMySessions(req.user!.sub);
    res.json(success(sessions));
  } catch (e) {
    next(e);
  }
}

export async function revokeSession(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.revokeSession(req.user!.sub, req.params.id);
    res.json(success({ message: 'Session revoked' }));
  } catch (e) {
    next(e);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const query = parsePaginationQuery(req);
    const result = await userService.listUsers({ ...query, search: req.query['search'] as string | undefined });
    res.json(success({ items: result.items, meta: { page: result.page, size: result.size, total: result.total, totalPages: result.totalPages } }));
  } catch (e) {
    next(e);
  }
}

export async function getUserById(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getUserById(req.params.id);
    res.json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function updateUserStatus(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.updateUserStatus(req.params.id, req.body.status, req.user!.sub);
    res.json(success({ message: 'User status updated' }));
  } catch (e) {
    next(e);
  }
}

export async function adminCreateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.adminCreateUser(req.body, req.user!.sub);
    res.status(201).json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function adminUpdateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.adminUpdateUser(req.params.id, req.body, req.user!.sub);
    res.json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function adminDeleteUser(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.adminDeleteUser(req.params.id, req.user!.sub);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}
