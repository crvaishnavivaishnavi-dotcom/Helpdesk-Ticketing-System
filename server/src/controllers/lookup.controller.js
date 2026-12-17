import prisma from '../config/prisma.js';

export const getCategories = async (req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  res.json(categories);
};

// Agents and admins, for the "assign to" dropdown
export const getAssignees = async (req, res) => {
  const users = await prisma.user.findMany({
    where: { role: { in: ['AGENT', 'ADMIN'] } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: 'asc' },
  });
  res.json(users);
};