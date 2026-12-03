import { PrismaClient } from "@prisma/client";

/**
 * Single Prisma client for the whole app.
 *
 * The connection is defined once in prisma/schema.prisma and resolved from
 * environment variables (never hardcoded):
 *   url       = env("POSTGRES_PRISMA_URL")       — pooled connection, runtime queries
 *   directUrl = env("POSTGRES_URL_NON_POOLING")  — direct connection, migrations
 *
 * Locally these point at the sandbox Postgres started by `bun run db:up`
 * (scripts/dev-db.mjs); on Vercel the Supabase integration injects both vars.
 * No datasourceUrl override here — overriding would shadow the schema envs
 * and was the cause of the "Unable to open the database file" failure when
 * the app still targeted SQLite.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Query logging is a dev aid only — never expose query streams in production.
    log: process.env.NODE_ENV === "production" ? [] : ["query"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
