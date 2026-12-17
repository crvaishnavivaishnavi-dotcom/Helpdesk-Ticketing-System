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

beforeAll(async () => {
  await setupData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Ticket API', () => {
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
      .set('Authorization', `Bearer ${tokenFor(employee)}`)
      .send({
        title: 'A',
        description: '',
        categoryId: category.id,
      });

    expect(response.status).toBe(400);
  });

  it('creates a ticket with valid data', async () => {
    const response = await api
      .post('/api/tickets')
      .set('Authorization', `Bearer ${tokenFor(employee)}`)
      .send({
        title: 'Printer Issue',
        description: 'The office printer is not working.',
        categoryId: category.id,
        priority: 'HIGH',
      });

    expect(response.status).toBe(201);
    expect(response.body.title).toBe('Printer Issue');
    expect(response.body.priority).toBe('HIGH');
  });

  it('allows an employee to view their own ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .get(`/api/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`);

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(ticket.id);
  });

  it('prevents an employee from viewing another employee ticket', async () => {
    const ticket = await createTestTicket(admin);

    const response = await api
      .get(`/api/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`);

    expect(response.status).toBe(403);
  });

  it('rejects an invalid ticket ID', async () => {
    const response = await api
      .get('/api/tickets/invalid')
      .set('Authorization', `Bearer ${tokenFor(employee)}`);

    expect(response.status).toBe(400);
  });

  it('returns 404 for a ticket that does not exist', async () => {
    const response = await api
      .get('/api/tickets/999999')
      .set('Authorization', `Bearer ${tokenFor(employee)}`);

    expect(response.status).toBe(404);
  });

  it('allows an employee to close their own ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/status`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`)
      .send({
        status: 'CLOSED',
      });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('CLOSED');
  });

  it('prevents an employee from changing their ticket to IN_PROGRESS', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/status`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`)
      .send({
        status: 'IN_PROGRESS',
      });

    expect(response.status).toBe(403);
  });

  it('allows an admin to assign a ticket to an agent', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .send({
        assignedToId: agent.id,
      });

    expect(response.status).toBe(200);
    expect(response.body.assignedToId).toBe(agent.id);
  });

  it('prevents an employee from assigning tickets', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .patch(`/api/tickets/${ticket.id}/assign`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`)
      .send({
        assignedToId: agent.id,
      });

    expect(response.status).toBe(403);
  });

  it('allows an admin to delete a ticket', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .delete(`/api/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Ticket deleted.');
  });

  it('prevents an employee from deleting tickets', async () => {
    const ticket = await createTestTicket(employee);

    const response = await api
      .delete(`/api/tickets/${ticket.id}`)
      .set('Authorization', `Bearer ${tokenFor(employee)}`);

    expect(response.status).toBe(403);
  });
});