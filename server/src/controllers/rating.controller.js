import prisma from '../config/prisma.js';
import { parseId } from '../utils/helpers.js';

export const rateTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const ticket = await prisma.ticket.findFirst({
  where: { id, deletedAt: null },
  include: { rating: true },
});
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });

    if (ticket.createdById !== req.user.id) {
      return res.status(403).json({ message: 'Only the person who raised a ticket can rate it.' });
    }
    if (ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED') {
      return res.status(400).json({ message: 'You can rate a ticket once it has been resolved.' });
    }
    if (ticket.rating) {
      return res.status(409).json({ message: 'You have already rated this ticket.' });
    }

    const { score, comment } = req.body;
    const rating = await prisma.rating.create({
      data: {
        score,
        comment: comment || null,
        ticketId: id,
        userId: req.user.id,
        agentId: ticket.assignedToId, // remember who handled it
      },
      select: { id: true, score: true, comment: true, createdAt: true },
    });

    res.status(201).json(rating);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'You have already rated this ticket.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};