import { Router } from 'express';
import {
  createTicket, getTickets, getTicketById,
  updateTicket, updateStatus, assignTicket, deleteTicket,
} from '../controllers/ticket.controller.js';
import { addComment } from '../controllers/comment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate); // every ticket route needs a logged-in user

/**
 * @swagger
 * /api/tickets:
 *   post:
 *     summary: Create a ticket
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, categoryId]
 *             properties:
 *               title: { type: string, example: Printer not working }
 *               description: { type: string, example: The 2nd floor printer shows a paper jam error. }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH, URGENT] }
 *               categoryId: { type: integer, example: 1 }
 *     responses:
 *       201: { description: Ticket created }
 *       400: { description: Validation error }
 */
router.post('/', createTicket);

/**
 * @swagger
 * /api/tickets:
 *   get:
 *     summary: List tickets (employees see only their own)
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: status, schema: { type: string, enum: [OPEN, IN_PROGRESS, RESOLVED, CLOSED] } }
 *       - { in: query, name: priority, schema: { type: string, enum: [LOW, MEDIUM, HIGH, URGENT] } }
 *       - { in: query, name: categoryId, schema: { type: integer } }
 *       - { in: query, name: assignedTo, schema: { type: string, enum: [me, unassigned] } }
 *       - { in: query, name: search, schema: { type: string } }
 *     responses:
 *       200: { description: Paginated list of tickets }
 */
router.get('/', getTickets);

/**
 * @swagger
 * /api/tickets/{id}:
 *   get:
 *     summary: Get one ticket with its comments
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Ticket details }
 *       403: { description: Not your ticket }
 *       404: { description: Not found }
 */
router.get('/:id', getTicketById);

/**
 * @swagger
 * /api/tickets/{id}:
 *   patch:
 *     summary: Edit title, description, priority or category
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               priority: { type: string, enum: [LOW, MEDIUM, HIGH, URGENT] }
 *               categoryId: { type: integer }
 *     responses:
 *       200: { description: Ticket updated }
 */
router.patch('/:id', updateTicket);

/**
 * @swagger
 * /api/tickets/{id}/status:
 *   patch:
 *     summary: Change ticket status (employees can only close their own)
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [OPEN, IN_PROGRESS, RESOLVED, CLOSED] }
 *     responses:
 *       200: { description: Status updated }
 */
router.patch('/:id/status', updateStatus);

/**
 * @swagger
 * /api/tickets/{id}/assign:
 *   patch:
 *     summary: Assign a ticket (agents to themselves, admins to anyone)
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [assignedToId]
 *             properties:
 *               assignedToId: { type: integer, nullable: true, example: 2 }
 *     responses:
 *       200: { description: Ticket assigned }
 */
router.patch('/:id/assign', authorize('AGENT', 'ADMIN'), assignTicket);

/**
 * @swagger
 * /api/tickets/{id}/comments:
 *   post:
 *     summary: Add a comment to a ticket
 *     tags: [Comments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content: { type: string, example: We are looking into this. }
 *     responses:
 *       201: { description: Comment added }
 */
router.post('/:id/comments', addComment);

/**
 * @swagger
 * /api/tickets/{id}:
 *   delete:
 *     summary: Delete a ticket (admin only)
 *     tags: [Tickets]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Ticket deleted }
 *       403: { description: Admin only }
 */
router.delete('/:id', authorize('ADMIN'), deleteTicket);

export default router;