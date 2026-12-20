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
  category,
} from './helpers.js';

const bearer = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

beforeAll(async () => {
  await setupData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Creating tickets', () => {
  it('rejects ticket creation without authentication', async () => {
    const response = await api.post('/api/tickets').send({
      title: 'Printer Issue',
      description: 'Printer is not working',
      categoryId: 1,
    });

    expect(response.status).toBe(401);
  });

  it('rejects invalid ticket data', async () => {
    const response = await api
      .post('/api/tickets')
      .set(bearer(employee))
      .send({ title: '', description: '', categoryId: category.id });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeDefined();
  });

  it('creates a ticket with valid data', async () => {
    const response = await api
      .post('/api/tickets')
      .set(bearer(employee))
      .send({
        title: 'Printer Issue',
        description: 'The office printer is not working.',
        categoryId: category.id,
        priority: 'HIGH',
      });

    expect(response.status).toBe(201);
    expect(response.body.title).toBe('Printer Issue');
    expect(response.body.priority).toBe('HIGH');
    expect(response.body.status).toBe('OPEN');
  });

  it('accepts the URGENT priority', async () => {
    const response = await api
      .post('/api/tickets')
      .set(bearer(employee))
      .send({
        title: 'Server down',
        description: 'Nobody can log in.',
        categoryId: category.id,
        priority: 'URGENT',
      });

    expect(response.status).toBe(201);
    expect(response.body.priority).toBe('URGENT');
  });

  it('rejects an unknown priority', async () => {
    const response = await api
      .post('/api/tickets')
      .set(bearer(employee))
      .send({
        title: 'Printer Issue',
        description: 'The office printer is not working.',
        categoryId: category.id,
        priority: 'SUPER',
      });

    expect(response.status).toBe(400);
  });
});

describe('Viewing tickets', () => {
  it('allows an employee to view their own ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api.get(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(ticket.id);
  });

  it("prevents an employee from viewing someone else's ticket", async () => {
    const ticket = await createTestTicket(admin);

    const response = await api.get(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(403);
  });

  it('rejects an invalid ticket ID', async () => {
    const response = await api.get('/api/tickets/invalid').set(bearer(employee));

    expect(response.status).toBe(400);
  });

  it('returns 404 for a ticket that does not exist', async () => {
    const response = await api.get('/api/tickets/999999').set(bearer(employee));

    expect(response.status).toBe(404);
  });
});

describe('Status changes', () => {
  it('prevents an employee from closing their own ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/status`)
      .set(bearer(employee))
      .send({ status: 'CLOSED' });

    expect(response.status).toBe(403);
  });

  it('prevents an employee from changing their ticket to IN_PROGRESS', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/status`)
      .set(bearer(employee))
      .send({ status: 'IN_PROGRESS' });

    expect(response.status).toBe(403);
  });

  it('allows an agent to change a ticket status', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/status`)
      .set(bearer(agent))
      .send({ status: 'IN_PROGRESS' });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('IN_PROGRESS');
  });
});

describe('Assigning tickets', () => {
  it('allows an admin to assign a ticket to an agent', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(admin))
      .send({ assignedToId: agent.id });

    expect(response.status).toBe(200);
    expect(response.body.assignedToId).toBe(agent.id);
  });

  it('prevents an employee from assigning tickets', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set(bearer(employee))
      .send({ assignedToId: agent.id });

    expect(response.status).toBe(403);
  });
});

describe('Deleting tickets', () => {
  it('allows an admin to delete a ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(admin));

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Ticket deleted.');
  });

  it('allows an employee to delete their own ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(200);
  });

  it("prevents an employee from deleting someone else's ticket", async () => {
    const ticket = await createTestTicket(admin);

    const response = await api.delete(`/api/tickets/${ticket.id}`).set(bearer(employee));

    expect(response.status).toBe(403);
  });
});