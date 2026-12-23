import prisma from '../config/prisma.js';

const ACTIVE = ['OPEN', 'IN_PROGRESS'];

export async function isAutoAssignOn() {
  const setting = await prisma.setting.findUnique({ where: { name: 'autoAssign' } });
  return setting?.value === 'true';
}

// Returns the id of the agent with the fewest active tickets, or null.
// Never throws: if anything goes wrong, the ticket is simply left unassigned.
export async function pickAutoAssignee(creatorId) {
  try {
    if (!(await isAutoAssignOn())) return null;

    const agents = await prisma.user.findMany({
      where: { role: 'AGENT', id: { not: creatorId } },
      select: {
        id: true,
        _count: {
  select: { assignedTickets: { where: { status: { in: ACTIVE }, deletedAt: null } } },
},
      },
    });
    if (agents.length === 0) return null;

    // Fewest active tickets first, and the lower id wins a tie
    agents.sort((a, b) => a._count.assignedTickets - b._count.assignedTickets || a.id - b.id);
    return agents[0].id;
  } catch (err) {
    console.error('Auto-assign failed:', err.message);
    return null;
  }
}