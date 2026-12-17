import { describe, it, expect } from 'vitest';
import { api } from './helpers.js';

describe('API health and error handling', () => {
  it('returns API health status', async () => {
    const response = await api.get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('returns JSON for unknown routes', async () => {
    const response = await api.get('/api/not-a-real-route');

    expect(response.status).toBe(404);
    expect(response.body.message).toBeDefined();
  });
});