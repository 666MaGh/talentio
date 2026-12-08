import { PrismaPg } from "@prisma/adapter-pg";
import type { Pool } from "pg";
import { PrismaClient } from "../generated/client";
import logger from "./logger";
import { createContextPool } from "./pg-pool";

/**
 * Every model call is started inside an extra async function.
 *
 * The connection pool (lib/pg-pool.ts) reads the request's RLS context from
 * an AsyncLocalStorage when a statement runs, and Prisma's dispatch drops
 * that store when a query is started directly from the calling tick: the
 * statement then runs with no context and reads nothing. Starting the call
 * one async frame deeper keeps the store all the way to the pool — the
 * difference is deterministic, not stylistic.
 */
const RAW_OPS = new Set(["$queryRaw", "$executeRaw", "$queryRawUnsafe", "$executeRawUnsafe"]);

function isModelDelegate(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).findUnique === "function" &&
    typeof (value as Record<string, unknown>).findMany === "function"
  );
}

const framedDelegates = new WeakMap<object, object>();

function inAsyncFrame(delegate: object): object {
  let framed = framedDelegates.get(delegate);
  if (!framed) {
    framed = new Proxy(delegate, {
      get(target, method) {
        const original = Reflect.get(target, method, target);
        if (typeof original !== "function") return original;
        return async (...args: unknown[]) => original.apply(target, args);
      },
    });
    framedDelegates.set(delegate, framed);
  }
  return framed;
}

function withAsyncFrames(client: PrismaClient): PrismaClient {
  return new Proxy(client, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop === "string" && isModelDelegate(value)) {
        return inAsyncFrame(value);
      }
      if (typeof prop === "string" && RAW_OPS.has(prop) && typeof value === "function") {
        return async (...args: unknown[]) =>
          (value as (...a: unknown[]) => unknown).apply(target, args);
      }
      return value;
    },
  });
}

function createPrismaClient() {
  const connectionString =
    process.env.DATABASE_URL ?? "postgres://talentio_app:talentio_app@localhost:5433/talentio";
  const pool = createContextPool(connectionString);
  // During `next build` the placeholder connection string points nowhere and
  // page-data collection still imports this module; the probe would kill the
  // build worker. The guard belongs to serving, not to building.
  if (process.env.NEXT_PHASE !== "phase-production-build") {
    assertRlsEnforced(pool);
  }
  const adapter = new PrismaPg(pool as unknown as Pool);
  return withAsyncFrames(new PrismaClient({ adapter }));
}

/**
 * Boot guard: with the policies from schema/rls.sql applied, a statement
 * without any context sees zero tenant rows. Anything else means the wall is
 * down and the process would leak across tenants, so it refuses to serve.
 */
function assertRlsEnforced(pool: ReturnType<typeof createContextPool>) {
  void pool
    .query(
      "SELECT (SELECT count(*) FROM pg_policies WHERE schemaname = 'public') AS policies, (SELECT count(*)::int FROM \"Job\") AS leaked",
    )
    .then((result) => {
      const policies = Number(result.rows[0]?.policies ?? 0);
      const leaked = Number(result.rows[0]?.leaked ?? 0);
      if (policies === 0 || leaked > 0) {
        logger.error({ policies, leaked }, "RLS: not enforced — refusing to serve");
        process.exit(1);
      }
    })
    .catch((error: unknown) => {
      logger.error({ error }, "RLS: enforcement probe failed — refusing to serve");
      process.exit(1);
    });
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
