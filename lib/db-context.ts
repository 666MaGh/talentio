import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The row-level-security context a query runs under. Set once per request
 * (or per background job) and applied to every database connection by
 * lib/pg-pool.ts; the Postgres policies in deploy/rls.sql read it.
 */
export type DbContext = {
  userId?: string;
  tenantId?: string;
  /** Narrow server-side lookups that run before a tenant is known. Never
   * derived from user input — see deploy/rls.sql. */
  bypass?: boolean;
};

const storage = new AsyncLocalStorage<DbContext>();

/** Identifies this module instance; a mismatch means the ALS is duplicated. */
export const ALS_INSTANCE_ID = `als-${Math.random().toString(36).slice(2)}`;

export function currentDbContext(): DbContext | undefined {
  return storage.getStore();
}

/** Runs a block with an explicit context; the block's queries and everything
 * they await see it. The extra async frame is not decoration: a Prisma call
 * started synchronously inside storage.run loses the store before the pool
 * sees it (Node 26 + Prisma dispatch), while one started inside an async
 * function keeps it. */
export function runWithDbContext<T>(ctx: DbContext, fn: () => Promise<T>): Promise<T> {
  return storage.run(ctx, async () => fn());
}

/**
 * Sets the context for the rest of the current async chain. Route handlers
 * call getActiveTenant() early; setting the store there (instead of wrapping
 * every handler) covers every query the handler runs afterwards.
 */
export function setDbContext(ctx: DbContext): void {
  storage.enterWith(ctx);
}
