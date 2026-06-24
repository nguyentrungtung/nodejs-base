import { Router } from 'express';
import { getLocale } from './i18n.controller';
import { publicRateLimit } from '@common/middleware/rate-limit.middleware';

export const i18nRouter = Router();

/**
 * @swagger
 * /api/v1/i18n/{lang}:
 *   get:
 *     summary: Get locale translation JSON
 *     tags: [i18n]
 *     parameters:
 *       - in: path
 *         name: lang
 *         required: true
 *         schema:
 *           type: string
 *           enum: [en, vi]
 *         description: Language code (e.g. en, vi)
 *     responses:
 *       200:
 *         description: Locale translations as JSON object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               additionalProperties:
 *                 type: string
 *       404:
 *         description: Locale not found
 */
i18nRouter.get('/:lang', publicRateLimit, getLocale);
