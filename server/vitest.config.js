import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Tests never need Postgres or a Gemini key: in-memory DB + mock AI.
    env: { NODE_ENV: 'test', DB_DRIVER: 'pgmem', AI_MODE: 'mock' }
  }
});
