import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import {
  api,
  prisma,
  setupData,
  tokenFor,
  employee,
  agent,
  admin,
  category,
} from './helpers.js';

const bearer = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

const setAutoAssign = (value) =>
  api.patch('/api/admin/settings').set(bearer(admin)).send({ autoAssign: value });

const createTicket = (user = employee) =>
  api.post('/api/tickets').set(bearer(user)).send({
    title: 'Laptop will not boot',
    description: 'It shows a black screen.',
    categoryId: category.id,
  });

const giveTickets = (assignedToId, count, status = 'OPEN') =>
  Promise.all(
    Array.from({ length: count }, () =>
      prisma.ticket.create({
        data: {
          title: 'Existing work',
          description: 'Already assigned.',
          status,
          createdById: employee.id,
          categoryId: category.id,
          assignedToId,
        },
      })
    )
  );

beforeAll(async () => {
  await setupData();
});

beforeEach(async () => {
  await prisma.setting.deleteMany();
  await prisma.ticket.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Auto-assign setting', () => {
  it('is off by default', async () => {
    const res = await api.get('/api/admin/settings').set(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.autoAssign).toBe(false);
  });

  it('lets an admin switch it on and off', async () => {
    expect((await setAutoAssign(true)).body.autoAssign).toBe(true);
    expect((await api.get('/api/admin/settings').set(bearer(admin))).body.autoAssign).toBe(true);
    expect((await setAutoAssign(false)).body.autoAssign).toBe(false);
  });

  it('rejects a value that is not true or false', async () => {
    const res = await api.patch('/api/admin/settings').set(bearer(admin)).send({ autoAssign: 'yes' });
    expect(res.status).toBe(400);
  });

  it('blocks agents and employees from changing it', async () => {
    const asAgent = await api.patch('/api/admin/settings').set(bearer(agent)).send({ autoAssign: true });
    const asEmployee = await api.patch('/api/admin/settings').set(bearer(employee)).send({ autoAssign: true });
    expect(asAgent.status).toBe(403);
    expect(asEmployee.status).toBe(403);
  });
});

describe('Auto-assigning new tickets', () => {
  it('leaves tickets unassigned while the setting is off', async () => {
    const res = await createTicket();
    expect(res.status).toBe(201);
    expect(res.body.assignedToId).toBeNull();
  });

  it('assigns a new ticket to the agent when the setting is on', async () => {
    await setAutoAssign(true);
    const res = await createTicket();
    expect(res.status).toBe(201);
    expect(res.body.assignedToId).toBe(agent.id);
  });

  it('picks the agent with the fewest active tickets', async () => {
    const agent2 = await prisma.user.create({
      data: { name: 'Second Agent', email: 'test.agent2@helpdesk.com', password: agent.password, role: 'AGENT' },
    });
    try {
      await setAutoAssign(true);
      await giveTickets(agent.id, 2);
      const res = await createTicket();
      expect(res.body.assignedToId).toBe(agent2.id);
    } finally {
      await prisma.ticket.deleteMany();
      await prisma.user.delete({ where: { id: agent2.id } });
    }
  });

  it('does not count closed tickets as workload', async () => {
    const agent2 = await prisma.user.create({
      data: { name: 'Second Agent', email: 'test.agent2@helpdesk.com', password: agent.password, role: 'AGENT' },
    });
    try {
      await setAutoAssign(true);
      await giveTickets(agent.id, 3, 'CLOSED'); // finished work
      await giveTickets(agent2.id, 1, 'OPEN'); // one active ticket
      const res = await createTicket();
      expect(res.body.assignedToId).toBe(agent.id);
    } finally {
      await prisma.ticket.deleteMany();
      await prisma.user.delete({ where: { id: agent2.id } });
    }
  });

  it('never assigns a ticket to its own creator', async () => {
    await setAutoAssign(true);
    const res = await createTicket(agent); // the only agent raises the ticket
    expect(res.status).toBe(201);
    expect(res.body.assignedToId).toBeNull();
  });

  it('leaves the ticket unassigned when there are no agents', async () => {
    await setAutoAssign(true);
    await prisma.user.update({ where: { id: agent.id }, data: { role: 'EMPLOYEE' } });
    try {
      const res = await createTicket();
      expect(res.status).toBe(201);
      expect(res.body.assignedToId).toBeNull();
    } finally {
      await prisma.user.update({ where: { id: agent.id }, data: { role: 'AGENT' } });
    }
  });

  it('keeps the assignment locked afterwards', async () => {
    await setAutoAssign(true);
    const created = await createTicket();
    const res = await api
      .patch(`/api/tickets/${created.body.id}/assign`)
      .set(bearer(admin))
      .send({ assignedToId: admin.id });
    expect(res.status).toBe(409);
  });
});