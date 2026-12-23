import prisma from '../config/prisma.js';
import { parseId, isText, canAccess } from '../utils/helpers.js';

export const addComment = async (req, res) => {
  try {
    const ticketId = parseId(req.params.id);
    if (!ticketId) return res.status(400).json({ message: 'Invalid ticket id.' });

    const { content } = req.body;
    if (!isText(content)) {
      return res.status(400).json({ message: 'Comment cannot be empty.' });
    }

    const ticket = await prisma.ticket.findFirst({ where: { id: ticketId, deletedAt: null } });
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (!canAccess(req.user, ticket)) {
      return res.status(403).json({ message: 'You cannot comment on this ticket.' });
    }
    if (ticket.status === 'CLOSED') {
      return res.status(400).json({ message: 'Cannot comment on a closed ticket.' });
    }

    const comment = await prisma.comment.create({
      data: { content: content.trim(), ticketId, userId: req.user.id },
      include: { user: { select: { id: true, name: true, role: true } } },
    });

    res.status(201).json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};