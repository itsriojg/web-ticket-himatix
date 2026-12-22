import path from 'node:path';
import dotenv from 'dotenv';
import { defineConfig } from 'vitest/config';

dotenv.config({ path: path.resolve(__dirname, '.env') });

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    globalSetup: ['./tests/global-setup.ts'],
    hookTimeout: 60_000,
    testTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      APP_URL: process.env.APP_URL ?? 'http://localhost:5173',
      API_URL: process.env.API_URL ?? 'http://localhost:5000',
      CORS_ORIGINS: process.env.CORS_ORIGINS ?? 'http://localhost:5173',
      DATABASE_URL: '',
      DB_HOST: process.env.DB_HOST ?? '127.0.0.1',
      DB_PORT: process.env.DB_PORT ?? '3307',
      DB_USER: process.env.DB_USER ?? 'exporia',
      DB_PASSWORD: process.env.DB_PASSWORD ?? '',
      DB_NAME: 'db_exporia_test',
      DB_TEST_ADMIN_USER: process.env.DB_TEST_ADMIN_USER ?? 'root',
      DB_TEST_ADMIN_PASSWORD: process.env.DB_TEST_ADMIN_PASSWORD ?? '',
      REDIS_URL: process.env.REDIS_URL ?? '',
      JWT_ACCESS_SECRET: 'exporia-test-access-secret-minimum-32-chars',
      ADMIN_TOKEN_TTL: '12h',
    },
  },
});
