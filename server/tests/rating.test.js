import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import {
  api,
  prisma,
  setupData,
  tokenFor,
  createTestTicket,
  employee,
  agent,
  admin,
} from './helpers.js';

const bearer = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

let other; // a second employee

// A ticket raised by the employee, in the given state
const ticketWith = async (status = 'RESOLVED', assignedToId = agent.id) => {
  const ticket = await createTestTicket(employee);
  return prisma.ticket.update({ where: { id: ticket.id }, data: { status, assignedToId } });
};

const rate = (ticketId, body, user = employee) =>
  api.post(`/api/tickets/${ticketId}/rating`).set(bearer(user)).send(body);

beforeAll(async () => {
  await setupData();
  other = await prisma.user.create({
    data: {
      name: 'Other Employee',
      email: 'test.other@helpdesk.com',
      password: employee.password,
      role: 'EMPLOYEE',
    },
  });
});

beforeEach(async () => {
  await prisma.ticket.deleteMany(); // ratings are removed with their tickets
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Rating a ticket', () => {
  it('lets the owner rate a resolved ticket and remembers the agent', async () => {
    const ticket = await ticketWith('RESOLVED');
    const res = await rate(ticket.id, { score: 5, comment: 'Quick fix, thanks.' });

    expect(res.status).toBe(201);
    expect(res.body.score).toBe(5);

    const saved = await prisma.rating.findUnique({ where: { ticketId: ticket.id } });
    expect(saved.agentId).toBe(agent.id);
    expect(saved.userId).toBe(employee.id);
  });

  it('lets the owner rate a closed ticket', async () => {
    const ticket = await ticketWith('CLOSED');
    const res = await rate(ticket.id, { score: 4 });
    expect(res.status).toBe(201);
  });

  it.each(['OPEN', 'IN_PROGRESS'])('rejects a rating while the ticket is %s', async (status) => {
    const ticket = await ticketWith(status);
    const res = await rate(ticket.id, { score: 5 });
    expect(res.status).toBe(400);
  });

  it('rejects a second rating on the same ticket', async () => {
    const ticket = await ticketWith('RESOLVED');
    await rate(ticket.id, { score: 5 });
    const res = await rate(ticket.id, { score: 1 });
    expect(res.status).toBe(409);

    const saved = await prisma.rating.findUnique({ where: { ticketId: ticket.id } });
    expect(saved.score).toBe(5);
  });

  it("stops another employee rating someone else's ticket", async () => {
    const ticket = await ticketWith('RESOLVED');
    const res = await rate(ticket.id, { score: 5 }, other);
    expect(res.status).toBe(403);
  });

  it('stops staff rating a ticket they did not raise', async () => {
    const ticket = await ticketWith('RESOLVED');
    expect((await rate(ticket.id, { score: 5 }, agent)).status).toBe(403);
    expect((await rate(ticket.id, { score: 5 }, admin)).status).toBe(403);
  });

  it('rejects scores outside 1 to 5 and non-numbers', async () => {
    const ticket = await ticketWith('RESOLVED');
    for (const score of [0, 6, 2.5, 'abc', undefined]) {
      const res = await rate(ticket.id, { score });
      expect(res.status).toBe(400);
    }
  });

  it('rejects a comment over 1000 characters', async () => {
    const ticket = await ticketWith('RESOLVED');
    const res = await rate(ticket.id, { score: 3, comment: 'x'.repeat(1001) });
    expect(res.status).toBe(400);
  });

  it('stores a blank comment as empty', async () => {
    const ticket = await ticketWith('RESOLVED');
    const res = await rate(ticket.id, { score: 3, comment: '   ' });
    expect(res.status).toBe(201);
    expect(res.body.comment).toBeNull();
  });

  it('returns 404 for an unknown ticket and 400 for a bad id', async () => {
    expect((await rate(999999, { score: 5 })).status).toBe(404);
    expect((await rate('abc', { score: 5 })).status).toBe(400);
  });
});

describe('Seeing and protecting rated tickets', () => {
  it('shows the rating to the owner and to staff', async () => {
    const ticket = await ticketWith('RESOLVED');
    await rate(ticket.id, { score: 4, comment: 'Good' });

    const asOwner = await api.get(`/api/tickets/${ticket.id}`).set(bearer(employee));
    const asAgent = await api.get(`/api/tickets/${ticket.id}`).set(bearer(agent));
    expect(asOwner.body.rating.score).toBe(4);
    expect(asAgent.body.rating.comment).toBe('Good');
  });

  it('keeps a rated closed ticket read-only', async () => {
    const ticket = await ticketWith('CLOSED');
    await rate(ticket.id, { score: 5 });

    const edit = await api.patch(`/api/tickets/${ticket.id}`).set(bearer(employee)).send({ title: 'New' });
    const status = await api.patch(`/api/tickets/${ticket.id}/status`).set(bearer(admin)).send({ status: 'OPEN' });
    expect(edit.status).toBe(403);
    expect(status.status).toBe(403);
  });

  it('hides the rating from reports while the ticket is in the trash', async () => {
    const ticket = await ticketWith('RESOLVED');
    await rate(ticket.id, { score: 5 });

    const res = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(admin));
    expect(res.status).toBe(200);

    const report = await api.get('/api/admin/satisfaction').set(bearer(admin));
    expect(report.body.total).toBe(0);
  });
});

describe('Satisfaction report', () => {
  it('is empty when nothing has been rated', async () => {
    const res = await api.get('/api/admin/satisfaction').set(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.average).toBeNull();
    expect(res.body.total).toBe(0);
    expect(res.body.byAgent).toEqual([]);
  });

  it('averages overall and per agent', async () => {
    const a = await ticketWith('RESOLVED', agent.id);
    const b = await ticketWith('CLOSED', agent.id);
    const c = await ticketWith('RESOLVED', admin.id);
    await rate(a.id, { score: 5 });
    await rate(b.id, { score: 4 });
    await rate(c.id, { score: 2 });

    const res = await api.get('/api/admin/satisfaction').set(bearer(admin));
    expect(res.body.total).toBe(3);
    expect(res.body.average).toBe(3.7);

    const byName = Object.fromEntries(res.body.byAgent.map((x) => [x.name, x]));
    expect(byName['Test Agent'].average).toBe(4.5);
    expect(byName['Test Agent'].count).toBe(2);
    expect(byName['Test Admin'].average).toBe(2);
  });

  it('is admin-only', async () => {
    expect((await api.get('/api/admin/satisfaction').set(bearer(agent))).status).toBe(403);
    expect((await api.get('/api/admin/satisfaction').set(bearer(employee))).status).toBe(403);
  });
});