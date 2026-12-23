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
const trash = (id, user = employee) => api.delete(`/api/tickets/${id}`).set(bearer(user));
const totalTickets = async () =>
  (await api.get('/api/admin/stats').set(bearer(admin))).body.totals.total;

beforeAll(async () => {
  await setupData();
});

beforeEach(async () => {
  await prisma.ticket.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Moving a ticket to the trash', () => {
  it('keeps the row and records who deleted it and when', async () => {
    const ticket = await createTestTicket(employee);

    const res = await trash(ticket.id);
    expect(res.status).toBe(200);

    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row).not.toBeNull();
    expect(row.deletedAt).not.toBeNull();
    expect(row.deletedById).toBe(employee.id);
  });

  it('hides the ticket from lists and from every role', async () => {
    const ticket = await createTestTicket(employee);
    await trash(ticket.id);

    const list = await api.get('/api/tickets?limit=50').set(bearer(admin));
    expect(list.body.data.some((t) => t.id === ticket.id)).toBe(false);

    for (const user of [employee, agent, admin]) {
      const res = await api.get(`/api/tickets/${ticket.id}`).set(bearer(user));
      expect(res.status).toBe(404);
    }
  });

  it('rejects deleting the same ticket twice', async () => {
    const ticket = await createTestTicket(employee);
    await trash(ticket.id);
    expect((await trash(ticket.id)).status).toBe(404);
  });

  it('leaves a trashed ticket out of the dashboard totals', async () => {
    const before = await totalTickets();
    const ticket = await createTestTicket(employee);
    expect(await totalTickets()).toBe(before + 1);

    await trash(ticket.id);
    expect(await totalTickets()).toBe(before);
  });

  it('blocks every change to a trashed ticket', async () => {
    const ticket = await createTestTicket(employee);
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'RESOLVED' } });
    await trash(ticket.id);
    const id = ticket.id;

    const edit = await api.patch(`/api/tickets/${id}`).set(bearer(admin)).send({ title: 'New' });
    const status = await api.patch(`/api/tickets/${id}/status`).set(bearer(admin)).send({ status: 'OPEN' });
    const assign = await api.patch(`/api/tickets/${id}/assign`).set(bearer(admin)).send({ assignedToId: agent.id });
    const comment = await api.post(`/api/tickets/${id}/comments`).set(bearer(admin)).send({ content: 'Hello' });
    const rating = await api.post(`/api/tickets/${id}/rating`).set(bearer(employee)).send({ score: 5 });

    for (const res of [edit, status, assign, comment, rating]) {
      expect(res.status).toBe(404);
    }
  });

  it('excludes ratings on trashed tickets from the satisfaction report', async () => {
    const ticket = await createTestTicket(employee);
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'RESOLVED' } });
    await api.post(`/api/tickets/${ticket.id}/rating`).set(bearer(employee)).send({ score: 5 });

    expect((await api.get('/api/admin/satisfaction').set(bearer(admin))).body.total).toBe(1);

    await trash(ticket.id);
    expect((await api.get('/api/admin/satisfaction').set(bearer(admin))).body.total).toBe(0);
  });
});

describe('The trash list', () => {
  it('shows trashed tickets to admins, with who deleted them', async () => {
    const ticket = await createTestTicket(employee);
    await trash(ticket.id);

    const res = await api.get('/api/admin/trash').set(bearer(admin));
    expect(res.status).toBe(200);

    const found = res.body.find((t) => t.id === ticket.id);
    expect(found).toBeDefined();
    expect(found.deletedBy.name).toBe('Test Employee');
  });

  it('does not list tickets that are not trashed', async () => {
    const ticket = await createTestTicket(employee);
    const res = await api.get('/api/admin/trash').set(bearer(admin));
    expect(res.body.some((t) => t.id === ticket.id)).toBe(false);
  });

  it('is admin-only', async () => {
    expect((await api.get('/api/admin/trash').set(bearer(agent))).status).toBe(403);
    expect((await api.get('/api/admin/trash').set(bearer(employee))).status).toBe(403);
  });
});

describe('Restoring a ticket', () => {
  it('brings the ticket back with its status and assignment intact', async () => {
    const ticket = await createTestTicket(employee);
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: { status: 'IN_PROGRESS', assignedToId: agent.id },
    });
    await trash(ticket.id);

    const res = await api.post(`/api/admin/trash/${ticket.id}/restore`).set(bearer(admin));
    expect(res.status).toBe(200);

    const back = await api.get(`/api/tickets/${ticket.id}`).set(bearer(employee));
    expect(back.status).toBe(200);
    expect(back.body.status).toBe('IN_PROGRESS');
    expect(back.body.assignedToId).toBe(agent.id);

    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.deletedAt).toBeNull();
    expect(row.deletedById).toBeNull();
  });

  it('cannot restore a ticket that is not in the trash', async () => {
    const ticket = await createTestTicket(employee);
    const res = await api.post(`/api/admin/trash/${ticket.id}/restore`).set(bearer(admin));
    expect(res.status).toBe(404);
  });

  it('stops non-admins restoring tickets', async () => {
    const ticket = await createTestTicket(employee);
    await trash(ticket.id);

    expect((await api.post(`/api/admin/trash/${ticket.id}/restore`).set(bearer(employee))).status).toBe(403);
    expect((await api.post(`/api/admin/trash/${ticket.id}/restore`).set(bearer(agent))).status).toBe(403);
  });
});

describe('Deleting forever', () => {
  it('removes the ticket and its comments for good', async () => {
    const ticket = await createTestTicket(employee);
    await prisma.comment.create({
      data: { content: 'Hi', ticketId: ticket.id, userId: employee.id },
    });
    await trash(ticket.id);

    const res = await api.delete(`/api/admin/trash/${ticket.id}`).set(bearer(admin));
    expect(res.status).toBe(200);
    expect(await prisma.ticket.findUnique({ where: { id: ticket.id } })).toBeNull();
    expect(await prisma.comment.count({ where: { ticketId: ticket.id } })).toBe(0);
  });

  it('refuses to delete a ticket that is not in the trash', async () => {
    const ticket = await createTestTicket(employee);
    const res = await api.delete(`/api/admin/trash/${ticket.id}`).set(bearer(admin));
    expect(res.status).toBe(404);
    expect(await prisma.ticket.findUnique({ where: { id: ticket.id } })).not.toBeNull();
  });

  it('is admin-only', async () => {
    const ticket = await createTestTicket(employee);
    await trash(ticket.id);
    expect((await api.delete(`/api/admin/trash/${ticket.id}`).set(bearer(agent))).status).toBe(403);
    expect((await api.delete(`/api/admin/trash/${ticket.id}`).set(bearer(employee))).status).toBe(403);
  });
});