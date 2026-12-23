import { Router } from 'express';
import {
  getStats,
  getUsers,
  updateUserRole,
  getSettings,
  updateSettings,
  getSatisfaction,
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getTrash, restoreTicket, purgeTicket } from '../controllers/trash.controller.js';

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

/**
 * @swagger
 * /api/admin/settings:
 *   get:
 *     summary: Read system settings (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Current settings }
 */
router.get('/settings', getSettings);

/**
 * @swagger
 * /api/admin/settings:
 *   patch:
 *     summary: Turn auto-assignment on or off (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [autoAssign]
 *             properties:
 *               autoAssign: { type: boolean }
 *     responses:
 *       200: { description: Setting saved }
 *       400: { description: Value is not true or false }
 */
router.patch('/settings', updateSettings);

/**
 * @swagger
 * /api/admin/satisfaction:
 *   get:
 *     summary: Employee satisfaction ratings, overall and per agent (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Average rating and per-agent averages }
 */
router.get('/satisfaction', getSatisfaction);


/**
 * @swagger
 * /api/admin/trash:
 *   get:
 *     summary: List tickets in the trash (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Deleted tickets, newest first }
 */
router.get('/trash', getTrash);

/**
 * @swagger
 * /api/admin/trash/{id}/restore:
 *   post:
 *     summary: Restore a ticket from the trash (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Ticket restored }
 *       404: { description: Not in the trash }
 */
router.post('/trash/:id/restore', restoreTicket);

/**
 * @swagger
 * /api/admin/trash/{id}:
 *   delete:
 *     summary: Permanently delete a trashed ticket (admin only)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Ticket permanently deleted }
 *       404: { description: Not in the trash }
 */
router.delete('/trash/:id', purgeTicket);

export default router;