/**
 * Applies schema/rls.sql (roles, grants and row-level-security policies) to
 * the database named by DATABASE_ADMIN_URL — the owner connection. Idempotent:
 * the SQL file drops and recreates its policies, so it is safe to run on
 * every deploy and every container start.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import "dotenv/config";

async function main() {
  const connectionString = process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_ADMIN_URL is required to apply the RLS policies.");
    process.exit(1);
  }

  const sql = readFileSync(path.join(process.cwd(), "schema", "rls.sql"), "utf8");
  const client = new Client({ connectionString });
  await client.connect();
  await client.query(sql);
  await client.end();
  console.log("RLS policies applied.");
}

main().catch((error) => {
  console.error("Applying RLS policies failed:", error);
  process.exit(1);
});
