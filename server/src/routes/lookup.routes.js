import { Router } from 'express';
import { getCategories, getAssignees } from '../controllers/lookup.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: List all ticket categories
 *     tags: [Lookup]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of categories }
 */
router.get('/categories', authenticate, getCategories);

/**
 * @swagger
 * /api/users/assignees:
 *   get:
 *     summary: List agents and admins (for assigning tickets)
 *     tags: [Lookup]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of users }
 *       403: { description: Not allowed }
 */
router.get('/users/assignees', authenticate, authorize('AGENT', 'ADMIN'), getAssignees);

export default router;