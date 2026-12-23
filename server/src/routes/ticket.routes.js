
import express from 'express';

import { rateTicket } from '../controllers/rating.controller.js';

import {
  createTicketSchema,
  updateTicketSchema,
  commentSchema,
  ratingSchema,
} from '../validators/schemas.js';

import {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  updateStatus,
  assignTicket,
  deleteTicket,
} from '../controllers/ticket.controller.js';

import { addComment } from '../controllers/comment.controller.js';

import {
  authenticate,
  authorize,
} from '../middleware/auth.js';

import { validate } from '../middleware/validate.js';

const router = express.Router();

// All ticket routes require authentication
router.use(authenticate);

// Create a new ticket
router.post(
  '/',
  validate(createTicketSchema),
  createTicket
);

// Get all tickets
router.get(
  '/',
  getTickets
);

// Get a single ticket
router.get(
  '/:id',
  getTicketById
);

// Update ticket details
router.patch(
  '/:id',
  validate(updateTicketSchema),
  updateTicket
);

// Update ticket status
router.patch(
  '/:id/status',
  updateStatus
);

// Assign ticket to an agent or admin
router.patch(
  '/:id/assign',
  authorize('AGENT', 'ADMIN'),
  assignTicket
);

// Add a comment to a ticket
router.post(
  '/:id/comments',
  validate(commentSchema),
  addComment
);

/**
 * @swagger
 * /api/tickets/{id}/rating:
 *   post:
 *     summary: Rate the support on a resolved or closed ticket (ticket owner only, once)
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
 *             required: [score]
 *             properties:
 *               score: { type: integer, minimum: 1, maximum: 5, example: 5 }
 *               comment: { type: string, example: Fixed quickly, thank you. }
 *     responses:
 *       201: { description: Rating saved }
 *       400: { description: Invalid score, or ticket is not resolved yet }
 *       403: { description: Not your ticket }
 *       409: { description: Already rated }
 */
router.post('/:id/rating', validate(ratingSchema), rateTicket);

// Delete ticket (admin only)
router.delete('/:id', deleteTicket);

export default router;
