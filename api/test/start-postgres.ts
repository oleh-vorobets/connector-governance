import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';

const run = promisify(execFile);
const apiRoot = resolve(import.meta.dirname, '..');

export interface StartedPostgres {
  connectionString: string;
  stop: () => Promise<void>;
}

/** Starts a disposable PostgreSQL with the real migrations applied. */
export async function startPostgres(): Promise<StartedPostgres> {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const connectionString = container.getConnectionUri();
  const stop = async () => {
    await container.stop();
  };

  try {
    await run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      cwd: apiRoot,
      env: { ...process.env, DATABASE_URL: connectionString },
    });
  } catch (error) {
    await stop();
    throw error;
  }

  return { connectionString, stop };
}
