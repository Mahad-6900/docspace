import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const DATA_DIR = path.resolve('.pgdata-test');
const PORT = 5434;
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  `postgresql://postgres:postgres@localhost:${PORT}/docspace_test?schema=public`;

/**
 * Start a throw-away PostgreSQL server for the integration tests and apply the
 * real Prisma migrations to it. Stopped and deleted after the run.
 */
export default async function globalSetup() {
  if (existsSync(DATA_DIR)) rmSync(DATA_DIR, { recursive: true, force: true });

  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    port: PORT,
    user: 'postgres',
    password: 'postgres',
    persistent: false,
    onLog: () => {},
  });

  await pg.initialise();
  await pg.start();
  await pg.createDatabase('docspace_test');

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL },
    stdio: 'pipe',
  });

  return async () => {
    await pg.stop();
  };
}
