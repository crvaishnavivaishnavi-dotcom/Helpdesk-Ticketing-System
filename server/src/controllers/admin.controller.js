import prisma from '../config/prisma.js';
import { parseId } from '../utils/helpers.js';
import { isAutoAssignOn } from '../services/autoAssign.js';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const ROLES = ['EMPLOYEE', 'AGENT', 'ADMIN'];

const live = { deletedAt: null }; // tickets that are not in the trash

// Turns groupBy rows into [{ name, value }], with 0 for values that have no tickets
const fillCounts = (keys, rows, field) =>
  keys.map((key) => ({
    name: key,
    value: rows.find((r) => r[field] === key)?._count._all ?? 0,
  }));

export const getStats = async (req, res) => {
  try {
    const [total, unassigned, byStatus, byPriority, categories, staff] = await Promise.all([
      prisma.ticket.count({ where: live }),
      // Tickets nobody is working on yet (closed ones don't count)
      prisma.ticket.count({ where: { ...live, assignedToId: null, status: { not: 'CLOSED' } } }),
      prisma.ticket.groupBy({ by: ['status'], where: live, _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['priority'], where: live, _count: { _all: true } }),
      prisma.category.findMany({
        select: { name: true, _count: { select: { tickets: { where: live } } } },
        orderBy: { name: 'asc' },
      }),
      prisma.user.findMany({
        where: { role: { in: ['AGENT', 'ADMIN'] } },
        select: {
          name: true,
          _count: {
            select: {
              assignedTickets: { where: { ...live, status: { in: ['OPEN', 'IN_PROGRESS'] } } },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const status = fillCounts(STATUSES, byStatus, 'status');

    res.json({
      totals: {
        total,
        open: status.find((s) => s.name === 'OPEN').value,
        inProgress: status.find((s) => s.name === 'IN_PROGRESS').value,
        unassigned,
      },
      byStatus: status,
      byPriority: fillCounts(PRIORITIES, byPriority, 'priority'),
      byCategory: categories.map((c) => ({ name: c.name, value: c._count.tickets })),
      workload: staff.map((s) => ({ name: s.name, value: s._count.assignedTickets })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            createdTickets: { where: live },
            assignedTickets: { where: live },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const updateUserRole = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id.' });

    const { role } = req.body;
    if (!ROLES.includes(role)) {
      return res.status(400).json({ message: `Role must be one of: ${ROLES.join(', ')}` });
    }
    // Stops the last admin from accidentally locking everyone out
    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot change your own role.' });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return res.status(404).json({ message: 'User not found.' });

    // A plain employee cannot work on tickets, so release any unclosed ones assigned to them
    const [, updated] = await prisma.$transaction([
      role === 'EMPLOYEE'
        ? prisma.ticket.updateMany({
            where: { assignedToId: id, status: { not: 'CLOSED' } },
            data: { assignedToId: null },
          })
        : prisma.ticket.updateMany({ where: { id: -1 }, data: {} }), // no-op
      prisma.user.update({
        where: { id },
        data: { role },
        select: { id: true, name: true, email: true, role: true },
      }),
    ]);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const getSettings = async (req, res) => {
  try {
    res.json({ autoAssign: await isAutoAssignOn() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const updateSettings = async (req, res) => {
  try {
    const { autoAssign } = req.body;
    if (typeof autoAssign !== 'boolean') {
      return res.status(400).json({ message: 'autoAssign must be true or false.' });
    }
    await prisma.setting.upsert({
      where: { name: 'autoAssign' },
      update: { value: String(autoAssign) },
      create: { name: 'autoAssign', value: String(autoAssign) },
    });
    res.json({ autoAssign });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

export const getSatisfaction = async (req, res) => {
  try {
    const [overall, perAgent] = await Promise.all([
      prisma.rating.aggregate({
        where: { ticket: live },
        _avg: { score: true },
        _count: { _all: true },
      }),
      prisma.rating.groupBy({
        by: ['agentId'],
        where: { agentId: { not: null }, ticket: live },
        _avg: { score: true },
        _count: { _all: true },
      }),
    ]);

    const agents = await prisma.user.findMany({
      where: { id: { in: perAgent.map((r) => r.agentId) } },
      select: { id: true, name: true },
    });
    const round = (n) => Math.round(n * 10) / 10;

    res.json({
      average: overall._avg.score === null ? null : round(overall._avg.score),
      total: overall._count._all,
      byAgent: perAgent
        .map((r) => ({
          id: r.agentId,
          name: agents.find((a) => a.id === r.agentId)?.name ?? 'Unknown',
          average: round(r._avg.score),
          count: r._count._all,
        }))
        .sort((a, b) => b.average - a.average || b.count - a.count),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};