import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';
import { administrator } from './e2e/administrator';

const API_URL = 'http://localhost:3100';
const WEB_URL = 'http://localhost:3101';
// Its own database on the server from api/compose.yaml, never the development
// one. The first migration creates it.
const DATABASE_URL = 'postgresql://app:app@localhost:5432/web_e2e';

const throwawaySecret = () => randomBytes(32).toString('hex');
const next = 'node node_modules/next/dist/bin/next';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: WEB_URL, channel: 'chrome' },
  webServer: [
    {
      command: [
        'pnpm build',
        'pnpm exec prisma migrate deploy',
        'echo "$ADMIN_PASSWORD" | node dist/cli/create-administrator.js "$ADMIN_EMAIL"',
        'exec node dist/main.js',
      ].join(' && '),
      cwd: '../api',
      env: {
        PORT: '3100',
        DATABASE_URL,
        JWT_SECRET: throwawaySecret(),
        ENROLLMENT_KEY: throwawaySecret(),
        RATE_LIMIT: '1000',
        ADMIN_EMAIL: administrator.email,
        ADMIN_PASSWORD: administrator.password,
      },
      url: `${API_URL}/health`,
      timeout: 120_000,
    },
    {
      command: `${next} build && exec ${next} start --port 3101`,
      env: { API_URL },
      port: 3101,
      timeout: 120_000,
    },
  ],
});
