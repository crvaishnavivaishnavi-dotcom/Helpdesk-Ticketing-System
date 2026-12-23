import prisma from '../config/prisma.js';
import { parseId } from '../utils/helpers.js';

const inTrash = { deletedAt: { not: null } };

export const getTrash = async (req, res) => {
  try {
    const tickets = await prisma.ticket.findMany({
      where: inTrash,
      include: {
        createdBy: { select: { id: true, name: true } },
        deletedBy: { select: { id: true, name: true } },
        category: true,
      },
      orderBy: { deletedAt: 'desc' },
      take: 200,
    });
    res.json(tickets);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// Puts a ticket back exactly as it was (same status, assignment, comments)
export const restoreTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const result = await prisma.ticket.updateMany({
      where: { id, ...inTrash },
      data: { deletedAt: null, deletedById: null },
    });
    if (result.count === 0) {
      return res.status(404).json({ message: 'Ticket not found in the trash.' });
    }
    res.json({ message: 'Ticket restored.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// Deletes a trashed ticket for good. Its comments and rating are removed too.
export const purgeTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const result = await prisma.ticket.deleteMany({ where: { id, ...inTrash } });
    if (result.count === 0) {
      return res.status(404).json({ message: 'Ticket not found in the trash.' });
    }
    res.json({ message: 'Ticket permanently deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};