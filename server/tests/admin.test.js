import { describe, it, expect } from 'vitest';
import { api } from './helpers.js';

describe('Admin routes', () => {
  it('rejects unauthorized admin access', async () => {
    const response = await api.get('/api/admin/stats');

    expect(response.status).toBe(401);
  });
});