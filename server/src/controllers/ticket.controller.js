import prisma from '../config/prisma.js';
import { parseId, isText, canAccess } from '../utils/helpers.js';
import { notifyNewTicket, notifyTicketAssigned } from '../services/mail.js';
import { pickAutoAssignee } from '../services/autoAssign.js';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const CLOSED_MESSAGE = 'This ticket is closed and can only be viewed.';
const LOCKED_MESSAGE = 'This ticket is already assigned. An assignment cannot be changed.';

const ticketInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
  assignedTo: { select: { id: true, name: true, email: true } },
  category: true,
};

// A ticket that is in the trash behaves as if it does not exist
const findLive = (id) => prisma.ticket.findFirst({ where: { id, deletedAt: null } });

export const createTicket = async (req, res) => {
  try {
    const { title, description, priority, categoryId } = req.body;

    if (!isText(title) || !isText(description) || !parseId(categoryId)) {
      return res.status(400).json({ message: 'Title, description and categoryId are required.' });
    }
    if (title.length > 200) {
      return res.status(400).json({ message: 'Title must be 200 characters or fewer.' });
    }
    if (priority && !PRIORITIES.includes(priority)) {
      return res.status(400).json({ message: `Priority must be one of: ${PRIORITIES.join(', ')}` });
    }

    const category = await prisma.category.findUnique({ where: { id: Number(categoryId) } });
    if (!category) {
      return res.status(400).json({ message: 'Category does not exist.' });
    }

    const created = await prisma.ticket.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        priority: priority || 'MEDIUM',
        categoryId: category.id,
        createdById: req.user.id,
      },
      include: ticketInclude,
    });

    // If auto-assignment is on, hand the ticket to the least busy agent
    let ticket = created;
    const agentId = await pickAutoAssignee(created.createdById);
    if (agentId) {
      ticket = await prisma.ticket.update({
        where: { id: created.id },
        data: { assignedToId: agentId },
        include: ticketInclude,
      });
    }

    notifyNewTicket(ticket);                    // other agents and admins
    if (agentId) notifyTicketAssigned(ticket);  // the chosen agent
    res.status(201).json(ticket);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const getTickets = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
    const { status, priority, categoryId, search, assignedTo } = req.query;

    if (status && !STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(', ')}` });
    }
    if (priority && !PRIORITIES.includes(priority)) {
      return res.status(400).json({ message: `Priority must be one of: ${PRIORITIES.join(', ')}` });
    }

    const where = { deletedAt: null };

    // Employees only ever see their own tickets
    if (req.user.role === 'EMPLOYEE') where.createdById = req.user.id;

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (parseId(categoryId)) where.categoryId = Number(categoryId);

    if (assignedTo === 'me') where.assignedToId = req.user.id;
    else if (assignedTo === 'unassigned') where.assignedToId = null;

    // MySQL text search is case-insensitive by default
    if (isText(search)) {
      where.OR = [
        { title: { contains: search.trim() } },
        { description: { contains: search.trim() } },
      ];
    }

    const [tickets, total] = await prisma.$transaction([
      prisma.ticket.findMany({
        where,
        include: ticketInclude,
        // MySQL sorts ENUM columns by definition order: OPEN, IN_PROGRESS, RESOLVED, CLOSED
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.ticket.count({ where }),
    ]);

    res.json({
      data: tickets,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const getTicketById = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const ticket = await prisma.ticket.findFirst({
      where: { id, deletedAt: null },
      include: {
        ...ticketInclude,
        rating: { select: { score: true, comment: true, createdAt: true } },
        comments: {
          include: { user: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (!canAccess(req.user, ticket)) {
      return res.status(403).json({ message: 'You cannot view this ticket.' });
    }

    res.json(ticket);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const updateTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const ticket = await findLive(id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (!canAccess(req.user, ticket)) {
      return res.status(403).json({ message: 'You cannot edit this ticket.' });
    }
    if (ticket.status === 'CLOSED') {
      return res.status(403).json({ message: CLOSED_MESSAGE });
    }
    if (req.user.role === 'EMPLOYEE' && ticket.status !== 'OPEN') {
      return res.status(403).json({ message: 'You can only edit tickets that are still open.' });
    }

    const { title, description, priority, categoryId } = req.body;
    const data = {};

    if (title !== undefined) {
      if (!isText(title) || title.length > 200) {
        return res.status(400).json({ message: 'Title must be 1 to 200 characters.' });
      }
      data.title = title.trim();
    }
    if (description !== undefined) {
      if (!isText(description)) {
        return res.status(400).json({ message: 'Description cannot be empty.' });
      }
      data.description = description.trim();
    }
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: `Priority must be one of: ${PRIORITIES.join(', ')}` });
      }
      data.priority = priority;
    }
    if (categoryId !== undefined) {
      const category = parseId(categoryId)
        ? await prisma.category.findUnique({ where: { id: Number(categoryId) } })
        : null;
      if (!category) return res.status(400).json({ message: 'Category does not exist.' });
      data.categoryId = category.id;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update.' });
    }

    const updated = await prisma.ticket.update({ where: { id }, data, include: ticketInclude });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const updateStatus = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    if (req.user.role === 'EMPLOYEE') {
      return res.status(403).json({ message: "Only agents and admins can change a ticket's status." });
    }

    const { status } = req.body;
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const ticket = await findLive(id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (ticket.status === 'CLOSED') {
      return res.status(403).json({ message: CLOSED_MESSAGE });
    }

    const updated = await prisma.ticket.update({
      where: { id },
      data: { status },
      include: ticketInclude,
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const assignTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    // null is rejected too: an assignment can never be removed
    const targetId = parseId(req.body.assignedToId);
    if (!targetId) {
      return res.status(400).json({ message: 'A valid assignedToId is required. Assignments cannot be removed.' });
    }

    const ticket = await findLive(id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (ticket.status === 'CLOSED') return res.status(403).json({ message: CLOSED_MESSAGE });
    if (ticket.assignedToId !== null) return res.status(409).json({ message: LOCKED_MESSAGE });

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || target.role === 'EMPLOYEE') {
      return res.status(400).json({ message: 'Tickets can only be assigned to an agent or admin.' });
    }

    // Agents can only assign tickets to themselves
    if (req.user.role === 'AGENT' && targetId !== req.user.id) {
      return res.status(403).json({ message: 'Agents can only assign tickets to themselves.' });
    }

    // Atomic claim: if two people assign at the same moment, only the first succeeds
    const claimed = await prisma.ticket.updateMany({
      where: { id, assignedToId: null, deletedAt: null, status: { not: 'CLOSED' } },
      data: { assignedToId: targetId },
    });
    if (claimed.count === 0) {
      return res.status(409).json({ message: LOCKED_MESSAGE });
    }

    const updated = await prisma.ticket.findUnique({ where: { id }, include: ticketInclude });

    notifyTicketAssigned(updated); // email the new assignee in the background
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// Moves a ticket to the trash. An admin can restore it or delete it forever.
export const deleteTicket = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid ticket id.' });

    const ticket = await findLive(id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });

    if (req.user.role === 'AGENT') {
      return res.status(403).json({ message: 'Agents cannot delete tickets.' });
    }
    if (req.user.role === 'EMPLOYEE') {
      if (ticket.createdById !== req.user.id) {
        return res.status(403).json({ message: 'You can only delete your own tickets.' });
      }
      if (ticket.status === 'CLOSED') {
        return res.status(403).json({ message: CLOSED_MESSAGE });
      }
    }

    await prisma.ticket.update({
      where: { id },
      data: { deletedAt: new Date(), deletedById: req.user.id },
    });
    res.json({ message: 'Ticket deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};