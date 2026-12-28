#!/usr/bin/env node
/**
 * Local development database helper.
 *
 * Uses `embedded-postgres` to run a real PostgreSQL server without a system
 * install. This is only for local development and tests. Production uses a
 * hosted PostgreSQL (Supabase, Neon, ...) through DATABASE_URL.
 *
 *   node scripts/db.mjs start   # start server on port 5433, keep running
 *   node scripts/db.mjs stop    # stop the server
 *   node scripts/db.mjs status  # check whether the server is running
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const DATA_DIR = path.resolve('.pgdata');
const PORT = Number(process.env.EMBEDDED_PG_PORT ?? 5433);
const USER = 'postgres';
const PASSWORD = 'postgres';
const DB_NAME = 'docspace';
const PID_FILE = path.join(DATA_DIR, 'postmaster.pid');
const LOG_FILE = path.join(DATA_DIR, 'server.log');

const command = process.argv[2] ?? 'start';

function isRunning() {
  if (!existsSync(PID_FILE)) return false;
  const pid = Number(readFileSync(PID_FILE, 'utf8').split('\n')[0]);
  if (!pid) return false;
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  // A stopped runner can leave a zombie process with the same PID; treat it as not running.
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const state = stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3);
    if (state === 'Z') return false;
  } catch {
    // /proc is not available (macOS, Windows); trust the kill(0) check.
  }
  return true;
}

async function start() {
  if (isRunning()) {
    console.log(`PostgreSQL is already running (port ${PORT}).`);
    return;
  }
  // Remove a stale socket lock left by a postmaster that was killed (for example a VM restart).
  const lockFile = `/tmp/.s.PGSQL.${PORT}.lock`;
  if (existsSync(lockFile)) {
    const lockPid = Number(readFileSync(lockFile, 'utf8').trim());
    let alive = false;
    if (lockPid) {
      try {
        process.kill(lockPid, 0);
        const stat = readFileSync(`/proc/${lockPid}/stat`, 'utf8');
        alive = stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3) !== 'Z';
      } catch {
        alive = false;
      }
    }
    if (!alive) {
      rmSync(lockFile, { force: true });
      rmSync(`/tmp/.s.PGSQL.${PORT}`, { force: true });
    }
  }

  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    port: PORT,
    user: USER,
    password: PASSWORD,
    persistent: true,
    onLog: () => {},
    onError: (error) => console.error('PostgreSQL error:', error),
  });

  if (!existsSync(path.join(DATA_DIR, 'PG_VERSION'))) {
    console.log('Initialising PostgreSQL data directory...');
    await pg.initialise();
  }

  await pg.start();

  // The database survives restarts of the data directory only if we create it once.
  const dbFile = path.join(DATA_DIR, '.databases');
  const created = existsSync(dbFile) ? readFileSync(dbFile, 'utf8').split('\n') : [];
  if (!created.includes(DB_NAME)) {
    try {
      await pg.createDatabase(DB_NAME);
      spawnSync('sh', ['-c', `echo "${DB_NAME}" >> "${dbFile}"`]);
    } catch (error) {
      if (!String(error).includes('already exists')) throw error;
    }
  }

  console.log(`PostgreSQL is running on port ${PORT}.`);
  console.log(`DATABASE_URL="postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DB_NAME}?schema=public"`);
  console.log('Press Ctrl+C to stop.');

  const shutdown = async () => {
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  // Keep the event loop alive while the server runs.
  setInterval(() => {}, 1 << 30);
}

async function stop() {
  if (!isRunning()) {
    console.log('PostgreSQL is not running.');
    if (existsSync(PID_FILE)) rmSync(PID_FILE, { force: true });
    return;
  }
  const pid = Number(readFileSync(PID_FILE, 'utf8').split('\n')[0]);
  process.kill(pid, 'SIGINT');
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (!isRunning()) break;
  }
  console.log('PostgreSQL stopped.');
}

if (command === 'start') {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
} else if (command === 'stop') {
  stop();
} else if (command === 'status') {
  console.log(isRunning() ? `running on port ${PORT}` : 'not running');
} else {
  console.error(`Unknown command: ${command}`);
  process.exit(1);
}
