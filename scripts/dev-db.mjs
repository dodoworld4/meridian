/**
 * Sandbox/dev Postgres manager (idempotent).
 *
 * Production runs on Supabase Postgres via env vars injected by the Vercel
 * integration. Local development and the sandbox preview need a real
 * Postgres too (the app no longer supports SQLite), so `bun run db:up`
 * boots a small embedded cluster that stores its data under db/pgdata.
 *
 * Safe to run repeatedly:
 *   - if something already listens on the port, exit 0
 *   - initialise (initdb) only when db/pgdata is empty
 *   - create the app database only when missing
 *
 * The postgres daemon is started through pg_ctl (double-forked daemon), so it
 * keeps running after this script exits and survives between dev-server
 * restarts. Data persists across sandbox reboots.
 */
import EmbeddedPostgres from "embedded-postgres";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.LOCAL_PG_PORT || 5433);
const HOST = "127.0.0.1";
const DATA_DIR = path.resolve(process.cwd(), "db/pgdata");
const DB_NAME = "meridian";
const USER = "postgres";
const PASSWORD = "postgres";

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: HOST });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1500, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

const alreadyUp = await portOpen(PORT);
if (alreadyUp) {
  console.log(`[dev-db] Postgres already listening on ${HOST}:${PORT} — nothing to do`);
  process.exit(0);
}

const initialised = fs.existsSync(path.join(DATA_DIR, "PG_VERSION"));
if (!initialised) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log(`[dev-db] initialising new cluster in ${DATA_DIR} ...`);
}

/* Self-heal: sandbox file syncs can prune empty runtime directories from an
   existing cluster, which makes recovery fail with "could not open directory".
   Recreate every directory Postgres expects to exist before starting. */
if (initialised) {
  const runtimeDirs = [
    "pg_notify",
    "pg_tblspc",
    "pg_replslot",
    "pg_snapshots",
    "pg_stat_tmp",
    "pg_stat",
    "pg_serial",
    "pg_dynshmem",
    "pg_twophase",
    "pg_commit_ts",
    "pg_subtrans",
    "pg_wal/archive_status",
    "pg_wal/summaries",
    "pg_logical/snapshots",
    "pg_logical/mappings",
    "pg_multixact/members",
    "pg_multixact/offsets",
  ];
  for (const dir of runtimeDirs) {
    fs.mkdirSync(path.join(DATA_DIR, dir), { recursive: true });
  }
  // A stale lock file from an unclean shutdown blocks startup.
  fs.rmSync(path.join(DATA_DIR, "postmaster.pid"), { force: true });
}

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  onLog: () => {}, // keep dev.log clean; server output lands in db/pgdata/server.log
  onError: (msg) => console.error("[dev-db]", msg),
});

if (!initialised) {
  await pg.initialise();
}

console.log(`[dev-db] starting Postgres on ${HOST}:${PORT} ...`);
await pg.start();

try {
  await pg.createDatabase(DB_NAME);
  console.log(`[dev-db] created database "${DB_NAME}"`);
} catch (err) {
  if (/already exists/i.test(String(err?.message ?? err))) {
    console.log(`[dev-db] database "${DB_NAME}" already exists`);
  } else {
    throw err;
  }
}

console.log(`[dev-db] ready — postgresql://${USER}:***@${HOST}:${PORT}/${DB_NAME}`);
process.exit(0);
