import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The row-level-security context a query runs under. Applied to every
 * database connection by lib/pg-pool.ts; the Postgres policies in
 * schema/rls.sql read it.
 */
export type DbContext = {
  userId?: string;
  tenantId?: string;
  /** Narrow server-side lookups that run before a tenant is known. Never
   * derived from user input — see schema/rls.sql. */
  bypass?: boolean;
};

/**
 * One AsyncLocalStorage per process, not per module instance.
 *
 * Next keeps separate module graphs per route and, in dev, re-evaluates them
 * freely; lib/prisma survives that by caching the client on globalThis — but
 * that client's pool reads the context through THIS module. If each module
 * graph got its own `storage`, a query started from one graph would write to
 * an ALS the pool never reads, and the statement would run with no context
 * (silently empty under RLS). Anchoring the store on globalThis pins every
 * copy of this module to the same instance.
 */
const contextGlobal = globalThis as unknown as {
  __talentioDbContextStorage?: AsyncLocalStorage<DbContext>;
};
const storage = (contextGlobal.__talentioDbContextStorage ??= new AsyncLocalStorage<DbContext>());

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
 * Opens a context scope around an entire request handler.
 *
 * Next resets the async context at await boundaries: anything set inside
 * getActiveTenant() (enterWith or a nested run) is gone by the time the rest
 * of the handler runs. A scope held open around the whole handler body is the
 * only thing that survives, so handlers are wrapped in this and
 * updateDbContext() then mutates the one object every later query reads.
 */
export function withDbContextScope<H extends (...args: never[]) => Promise<unknown>>(
  handler: H,
): H {
  return (async (...args: Parameters<H>) =>
    storage.run({} satisfies DbContext, () => handler(...args))) as H;
}

/**
 * Updates the context of the open scope. Only meaningful inside
 * withDbContextScope; outside one it sets a fresh ambient context, which
 * survives only within the current async frame.
 */
export function updateDbContext(patch: Partial<DbContext>): void {
  const store = storage.getStore();
  if (store) {
    Object.assign(store, patch);
    return;
  }
  storage.enterWith({ ...currentDbContext(), ...patch });
}

/**
 * Sets the context of the current async frame explicitly — for single blocks
 * whose queries all happen inside one function, such as token-authenticated
 * webhooks. Request handlers must use withDbContextScope instead.
 */
export function setDbContext(ctx: DbContext): void {
  storage.enterWith(ctx);
}
