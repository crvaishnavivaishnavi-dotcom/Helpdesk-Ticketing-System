import { defineConfig } from 'vitest/config';
import dotenv from 'dotenv';

const { parsed } = dotenv.config({ path: '.env.test' });

export default defineConfig({
  test: {
    env: parsed,
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false, // test files share one database, so they run one at a time
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});