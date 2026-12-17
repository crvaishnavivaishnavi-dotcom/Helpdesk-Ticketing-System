import 'dotenv/config';
import { beforeAll } from 'vitest';

beforeAll(() => {
  if (!process.env.DATABASE_URL?.includes('test')) {
    throw new Error(
      'Tests must use the test database. Check your .env.test file.'
    );
  }
});