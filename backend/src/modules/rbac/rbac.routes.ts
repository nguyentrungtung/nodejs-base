import { Router } from 'express';
import * as rbacController from './rbac.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { validate } from '@common/middleware/validate.middleware';
import { createRoleSchema, updateRoleSchema, assignPermissionsSchema, assignRolesSchema } from './rbac.schema';

export const rbacRouter = Router();

/**
 * @swagger
 * /api/v1/roles:
 *   get:
 *     summary: List all roles
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Paginated list of roles
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
rbacRouter.get('/roles', authMiddleware, requirePermission('role.view'), rbacController.listRoles);

/**
 * @swagger
 * /api/v1/roles/{id}:
 *   get:
 *     summary: Get role by ID with assigned permissions
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Role details with permissions }
 *       404: { description: Role not found }
 */
rbacRouter.get('/roles/:id', authMiddleware, requirePermission('role.view'), rbacController.getRoleById);

/**
 * @swagger
 * /api/v1/roles:
 *   post:
 *     summary: Create a new role
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name]
 *             properties:
 *               code:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Role created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       409:
 *         description: Role code already exists
 */
rbacRouter.post(
  '/roles',
  authMiddleware,
  requirePermission('role.create'),
  validate(createRoleSchema),
  rbacController.createRole
);

/**
 * @swagger
 * /api/v1/roles/{id}:
 *   patch:
 *     summary: Update a role
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Role UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Role updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Role not found
 */
rbacRouter.patch(
  '/roles/:id',
  authMiddleware,
  requirePermission('role.update'),
  validate(updateRoleSchema),
  rbacController.updateRole
);

/**
 * @swagger
 * /api/v1/roles/{id}:
 *   delete:
 *     summary: Delete a role
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Role UUID
 *     responses:
 *       200:
 *         description: Role deleted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden — system roles cannot be deleted
 *       404:
 *         description: Role not found
 */
rbacRouter.delete('/roles/:id', authMiddleware, requirePermission('role.delete'), rbacController.deleteRole);

/**
 * @swagger
 * /api/v1/permissions:
 *   get:
 *     summary: List all permissions grouped by module
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Permissions grouped by module
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
rbacRouter.get(
  '/permissions',
  authMiddleware,
  requirePermission('permission.view'),
  rbacController.listPermissions
);

/**
 * @swagger
 * /api/v1/roles/{id}/permissions:
 *   post:
 *     summary: Assign permissions to a role
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Role UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [permissionIds]
 *             properties:
 *               permissionIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Permissions assigned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Role not found
 */
rbacRouter.post(
  '/roles/:id/permissions',
  authMiddleware,
  requirePermission('role.update'),
  validate(assignPermissionsSchema),
  rbacController.assignPermissionsToRole
);

/**
 * @swagger
 * /api/v1/roles/{id}/permissions/{permId}:
 *   delete:
 *     summary: Revoke a permission from a role
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Role UUID
 *       - in: path
 *         name: permId
 *         required: true
 *         schema:
 *           type: string
 *         description: Permission UUID
 *     responses:
 *       200:
 *         description: Permission revoked
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Role or permission not found
 */
rbacRouter.delete(
  '/roles/:id/permissions/:permId',
  authMiddleware,
  requirePermission('role.update'),
  rbacController.revokePermissionFromRole
);

/**
 * @swagger
 * /api/v1/users/{userId}/roles:
 *   post:
 *     summary: Assign roles to a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleIds]
 *             properties:
 *               roleIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Roles assigned to user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User or role not found
 */
rbacRouter.post(
  '/users/:userId/roles',
  authMiddleware,
  requirePermission('user.update.all'),
  validate(assignRolesSchema),
  rbacController.assignRolesToUser
);
