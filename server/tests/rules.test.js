import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

// Creates a ticket and sets its state directly in the database
const ticketWith = async (data = {}) => {
  const ticket = await createTestTicket(employee);
  if (Object.keys(data).length === 0) return ticket;
  return prisma.ticket.update({ where: { id: ticket.id }, data });
};

beforeAll(async () => {
  await setupData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Assignment is locked once set', () => {
  it('stops an admin reassigning an assigned ticket', async () => {
    const ticket = await ticketWith({ assignedToId: agent.id });

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(admin))
      .send({ assignedToId: admin.id });

    expect(response.status).toBe(409);
  });

  it('stops anyone removing an assignment', async () => {
    const ticket = await ticketWith({ assignedToId: agent.id });

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(admin))
      .send({ assignedToId: null });

    expect(response.status).toBe(400);

    const after = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(after.assignedToId).toBe(agent.id);
  });

  it('lets an agent assign an unassigned ticket to themselves', async () => {
    const ticket = await ticketWith();

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(agent))
      .send({ assignedToId: agent.id });

    expect(response.status).toBe(200);
    expect(response.body.assignedToId).toBe(agent.id);
  });

  it('stops an agent assigning a ticket to someone else', async () => {
    const ticket = await ticketWith();

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(agent))
      .send({ assignedToId: admin.id });

    expect(response.status).toBe(403);
  });

  it('refuses to assign a ticket to a plain employee', async () => {
    const ticket = await ticketWith();

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(admin))
      .send({ assignedToId: employee.id });

    expect(response.status).toBe(400);
  });
});

describe('Closed tickets are read-only', () => {
  it('rejects edits, status changes, assignment and comments', async () => {
    const ticket = await ticketWith({ status: 'CLOSED' });
    const id = ticket.id;

    const edit = await api.patch(`/api/tickets/${id}`).set(bearer(admin)).send({ title: 'New title' });
    const reopen = await api.patch(`/api/tickets/${id}/status`).set(bearer(admin)).send({ status: 'OPEN' });
    const assign = await api.patch(`/api/tickets/${id}/assign`).set(bearer(admin)).send({ assignedToId: agent.id });
    const comment = await api.post(`/api/tickets/${id}/comments`).set(bearer(admin)).send({ content: 'Hello' });

    expect(edit.status).toBe(403);
    expect(reopen.status).toBe(403);
    expect(assign.status).toBe(403);
    expect(comment.status).toBe(400);
  });

  it('stops the owner editing their own closed ticket', async () => {
    const ticket = await ticketWith({ status: 'CLOSED' });

    const response = await api
      .patch(`/api/tickets/${ticket.id}`)
      .set(bearer(employee))
      .send({ title: 'Changed' });

    expect(response.status).toBe(403);
  });

  it('still lets the owner view a closed ticket', async () => {
    const ticket = await ticketWith({ status: 'CLOSED' });

    const response = await api.get(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('CLOSED');
  });
});

describe('Deleting tickets', () => {
  it('stops an employee deleting a closed ticket', async () => {
    const ticket = await ticketWith({ status: 'CLOSED' });

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(403);
  });

  it('lets an admin delete a closed ticket', async () => {
    const ticket = await ticketWith({ status: 'CLOSED' });

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(admin));

    expect(response.status).toBe(200);
  });

  it('stops an agent deleting tickets', async () => {
    const ticket = await ticketWith();

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(agent));

    expect(response.status).toBe(403);
  });
});

describe('Ticket list order', () => {
  it('groups tickets as open, in progress, resolved, closed', async () => {
    await ticketWith({ status: 'CLOSED' });
    await ticketWith({ status: 'OPEN' });
    await ticketWith({ status: 'RESOLVED' });
    await ticketWith({ status: 'IN_PROGRESS' });
    await ticketWith({ status: 'OPEN' });

    const response = await api.get('/api/tickets?limit=50').set(bearer(agent));

    const order = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    const ranks = response.body.data.map((t) => order.indexOf(t.status));

    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(new Set(ranks).size).toBe(4);
  });
});