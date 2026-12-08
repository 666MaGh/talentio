import { currentDbContext, type DbContext } from "@/lib/db-context";
import { Pool } from "pg";
import type { PoolClient, QueryResult } from "pg";

/**
 * A connection pool that applies the request's RLS context to Postgres.
 *
 * Every statement goes through a client from this pool — pg-pool's own
 * query() checks one out through connect(), and the Prisma pg adapter pins
 * transaction clients the same way — so wrapping connect() covers all SQL.
 * Before a statement runs, the context is written to session-scoped GUCs on
 * the physical connection; the policies in schema/rls.sql read them. A
 * connection reused for a different context gets its GUCs rewritten, so one
 * tenant can never inherit another's.
 */
const SET_CONTEXT_SQL =
  "SELECT set_config('app.tenant_id', $1, false), set_config('app.user_id', $2, false), set_config('app.bypass_rls', $3, false)";

function contextKey(ctx: DbContext): string {
  return `${ctx.tenantId ?? ""}|${ctx.userId ?? ""}|${ctx.bypass ? "on" : ""}`;
}

/**
 * Stands in for a PoolClient: forwards the statement after making sure the
 * physical connection carries the current context. pg-pool drives queries
 * with a callback and everything else awaits a promise, so both shapes are
 * supported. pg-pool also inspects `_queryable` and listens for `error` on
 * the object it hands out, so the event API and those flags are forwarded.
 */
class ContextClient {
  _queryable = true;
  _ending = false;

  private lastKey: string | null = null;
  readonly on: PoolClient["on"];
  readonly once: PoolClient["once"];
  readonly removeListener: PoolClient["removeListener"];
  readonly removeAllListeners: PoolClient["removeAllListeners"];
  readonly emit: PoolClient["emit"];

  constructor(private readonly inner: PoolClient) {
    this.on = inner.on.bind(inner);
    this.once = inner.once.bind(inner);
    this.removeListener = inner.removeListener.bind(inner);
    this.removeAllListeners = inner.removeAllListeners.bind(inner);
    this.emit = inner.emit.bind(inner);
  }

  query(
    text: unknown,
    values?: unknown[],
    callback?: (err: Error, res: QueryResult) => void,
  ): Promise<QueryResult> | undefined {
    const ctx = currentDbContext() ?? {};
    const key = contextKey(ctx);

    const run = async (): Promise<QueryResult> => {
      if (this.lastKey !== key) {
        await this.inner.query(SET_CONTEXT_SQL, [
          ctx.tenantId ?? "",
          ctx.userId ?? "",
          ctx.bypass ? "on" : "",
        ]);
        this.lastKey = key;
      }
      return this.inner.query(text as string, values as unknown[]);
    };

    if (callback) {
      run().then(
        (res) => callback(undefined as unknown as Error, res),
        (err: Error) => callback(err, undefined as unknown as QueryResult),
      );
      return undefined;
    }
    return run();
  }

  release(err?: Error | boolean): void {
    this.inner.release(typeof err === "boolean" ? undefined : err);
  }
}

export class ContextPool extends Pool {
  override connect(): Promise<PoolClient>;
  override connect(callback: (err: Error, client: PoolClient) => void): void;
  override connect(
    callback?: (err: Error, client: PoolClient) => void,
  ): Promise<PoolClient> | void {
    if (callback) {
      super.connect((err, client) => {
        if (err || !client) {
          callback(err ?? new Error("Failed to acquire a database connection"), undefined as unknown as PoolClient);
          return;
        }
        callback(err as unknown as Error, this.wrap(client));
      });
      return;
    }
    return super.connect().then((client) => this.wrap(client));
  }

  private wrap(client: PoolClient): PoolClient {
    return new ContextClient(client) as unknown as PoolClient;
  }
}

export function createContextPool(connectionString: string): ContextPool {
  return new ContextPool({ connectionString, max: 10 });
}
