import { Router } from 'express';
import { getStats, getUsers, updateUserRole } from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('ADMIN')); // everything here is admin-only

/**
 * @swagger
 * /api/admin/stats:
 *   get:
 *     summary: Dashboard statistics (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Totals and chart data }
 *       403: { description: Admin only }
 */
router.get('/stats', getStats);

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     summary: List all users (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of users with ticket counts }
 */
router.get('/users', getUsers);

/**
 * @swagger
 * /api/admin/users/{id}/role:
 *   patch:
 *     summary: Change a user's role (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role]
 *             properties:
 *               role: { type: string, enum: [EMPLOYEE, AGENT, ADMIN] }
 *     responses:
 *       200: { description: Role updated }
 *       400: { description: Invalid role, or you tried to change your own }
 *       404: { description: User not found }
 */
router.patch('/users/:id/role', updateUserRole);

export default router;