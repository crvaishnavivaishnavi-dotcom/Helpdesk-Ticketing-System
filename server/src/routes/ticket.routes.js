import express from 'express';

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

import {
  createTicketSchema,
  updateTicketSchema,
  commentSchema,
} from '../validators/schemas.js';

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

// Delete ticket (admin only)
router.delete(
  '/:id',
  authorize('ADMIN'),
  deleteTicket
);

export default router;