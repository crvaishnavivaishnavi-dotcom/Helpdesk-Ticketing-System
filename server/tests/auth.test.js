import { describe, it, expect } from 'vitest';
import { api } from './helpers.js';

describe('Authentication validation', () => {
  it('rejects invalid registration data with a clear message', async () => {
    const response = await api
      .post('/api/auth/register')
      .send({ name: 'A', email: 'wrong-email', password: '123' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeDefined();
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  it('rejects invalid login data', async () => {
    const response = await api
      .post('/api/auth/login')
      .send({ email: 'wrong-email', password: '' });

    expect(response.status).toBe(400);
  });
});