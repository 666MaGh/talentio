/**
 * One-off import: moves every row from the SQLite database into Postgres.
 *
 * Run at cutover against a COPY of the production file — the original is
 * opened read-only and never written. The Postgres target must be empty
 * (fresh schema, migrations applied); the script refuses otherwise.
 *
 *   SQLITE_PATH=data/app.db \
 *   DATABASE_ADMIN_URL=postgres://owner:...@host/db \
 *   pnpm db:import-sqlite
 *
 * Reads SQLite through node:sqlite (no dependency), transforms each value to
 * the Postgres column type taken from information_schema, inserts through
 * Prisma in foreign-key order as the database owner, and verifies by table
 * counts and per-table row checksums.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import { PrismaClient } from "../generated/client";

const sqlitePath = process.env.SQLITE_PATH ?? "dev.db";
const adminUrl = process.env.DATABASE_ADMIN_URL;
if (!adminUrl) {
  console.error("DATABASE_ADMIN_URL is required (owner role, bypasses RLS).");
  process.exit(1);
}

const admin = new PrismaClient({
  adapter: new PrismaPg({ connectionString: adminUrl }),
});

/** Insert order: parents before children. */
const TABLES: Array<{ table: string; delegate: string }> = [
  { table: "Tenant", delegate: "tenant" },
  { table: "User", delegate: "user" },
  { table: "Membership", delegate: "membership" },
  { table: "PlatformSetting", delegate: "platformSetting" },
  { table: "Job", delegate: "job" },
  { table: "Requirement", delegate: "requirement" },
  { table: "ScreeningQuestion", delegate: "screeningQuestion" },
  { table: "ScreeningOption", delegate: "screeningOption" },
  // Model Application is @@map("Candidate"); ApplicationAnswer is @@map("CandidateAnswer").
  { table: "Candidate", delegate: "application" },
  { table: "CandidateAnswer", delegate: "applicationAnswer" },
  { table: "ApplicationCondition", delegate: "applicationCondition" },
  { table: "JobView", delegate: "jobView" },
  { table: "Evaluation", delegate: "evaluation" },
  { table: "Setting", delegate: "setting" },
  { table: "EmailTemplate", delegate: "emailTemplate" },
  { table: "TodoDismissal", delegate: "todoDismissal" },
  { table: "EmailLog", delegate: "emailLog" },
  { table: "Message", delegate: "message" },
  { table: "LlmUsage", delegate: "llmUsage" },
  { table: "Passkey", delegate: "passkey" },
  { table: "PasskeyChallenge", delegate: "passkeyChallenge" },
];

/**
 * Parses schema.prisma for the column↔field mapping: a model's table name
 * (@@map) and, per model, the physical column (@map on a field) behind each
 * Prisma field name. SQLite stores column names; Prisma createMany expects
 * field names.
 */
function parseSchema(schemaPath: string): Map<string, Map<string, string>> {
  const source = readFileSync(schemaPath, "utf8");
  const mapping = new Map<string, Map<string, string>>();
  let table: string | null = null;
  let columns: Map<string, string> | null = null;
  for (const line of source.split("\n")) {
    const model = line.match(/^model\s+(\w+)/);
    if (model) {
      table = model[1];
      columns = new Map<string, string>();
      continue;
    }
    if (/^\}/.test(line)) {
      if (table && columns) mapping.set(table, columns);
      table = null;
      columns = null;
      continue;
    }
    if (!table || !columns) continue;
    const tableMap = line.match(/@@map\("([^"]+)"\)/);
    if (tableMap) {
      table = tableMap[1];
      continue;
    }
    const fieldMatch = line.match(/^\s*(\w+)\s/);
    if (!fieldMatch) continue; // comments and blank lines
    const field = fieldMatch[1];
    const column = line.match(/@map\("([^"]+)"\)/);
    // Unmapped fields carry their own name as the physical column.
    columns.set(column ? column[1] : field, field);
  }
  return mapping;
}

async function pgColumns(table: string): Promise<Map<string, string>> {
  const rows = await admin.$queryRaw<{ column_name: string; data_type: string }[]>`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table}`;
  return new Map(rows.map((r) => [r.column_name, r.data_type]));
}

function transform(value: unknown, dataType: string): unknown {
  if (value === null || value === undefined) return null;
  if (dataType === "boolean") {
    if (typeof value === "number") return value !== 0;
    if (typeof value === "bigint") return value !== 0n;
    if (typeof value === "boolean") return value;
    throw new Error(`unexpected boolean value: ${String(value)}`);
  }
  if (dataType.includes("timestamp") || dataType === "date") {
    if (typeof value === "number" || typeof value === "bigint") {
      const fromNumber = new Date(Number(value));
      if (Number.isNaN(fromNumber.getTime())) throw new Error(`unparseable datetime: ${String(value)}`);
      return fromNumber;
    }
    return parseSqliteDate(String(value));
  }
  if (dataType === "jsonb" || dataType === "json") {
    if (typeof value !== "string") return value;
    return JSON.parse(value);
  }
  if (dataType === "bigint") return BigInt(value as number | string | bigint);
  if (
    dataType === "integer" ||
    dataType === "smallint" ||
    dataType.includes("double") ||
    dataType === "real"
  ) {
    return typeof value === "bigint" ? Number(value) : value;
  }
  // Text-family columns, including Prisma enums (USER-DEFINED in Postgres).
  if (value instanceof Uint8Array) return Buffer.from(value).toString();
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return value;
}

/**
 * Prisma stores SQLite DateTimes as naive strings in UTC. A string like
 * "2026-11-24 17:34:09" parsed directly would land in the server's local
 * timezone, so a missing zone marker means UTC.
 */
function parseSqliteDate(value: string): Date {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value);
  const date = hasZone
    ? new Date(value)
    : new Date(`${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`unparseable datetime: ${value}`);
  return date;
}

/** Stable JSON: sorted keys, Dates as ISO, BigInt as string — so the source
 * and the imported target compare equal regardless of read order. Tables
 * without an id column are sorted by their whole canonical row. */
function canonicalize(rows: unknown[]): string {
  const sorted = rows
    .map(stableValue)
    .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  return JSON.stringify(sorted);
}

function stableValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stableValue(item)]),
    );
  }
  return value;
}

async function readSourceRows(
  db: DatabaseSync,
  table: string,
  columnTypes: Map<string, string>,
  columnToField: Map<string, string>,
): Promise<Record<string, unknown>[]> {
  const stmt = db.prepare(`SELECT * FROM "${table}"`);
  stmt.setReadBigInts(true);
  const rawRows = stmt.all() as Record<string, unknown>[];
  return rawRows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [column, value] of Object.entries(row)) {
      const field = columnToField.get(column);
      if (!field) continue; // column not part of the Prisma model
      const dataType = columnTypes.get(column);
      if (dataType === undefined) continue; // column dropped from the schema
      out[field] = transform(value, dataType);
    }
    return out;
  });
}

async function main() {
  const schemaMaps = parseSchema(path.join(process.cwd(), "schema", "schema.prisma"));
  const db = new DatabaseSync(sqlitePath, { readOnly: true });
  // The target must be empty: this script populates a fresh schema, it does
  // not merge into existing data.
  for (const { table } of TABLES) {
    // The table name comes from the hardcoded list above, not from input.
    const result = await admin.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM "${table}"`,
    );
    if (Number(result[0].n) > 0) {
      console.error(`Refusing: target table "${table}" already has rows.`);
      process.exit(1);
    }
  }

  for (const { table, delegate } of TABLES) {
    const columnTypes = await pgColumns(table);
    const transformed = await readSourceRows(db, table, columnTypes, schemaMaps.get(table) ?? new Map());

    // The delegate is selected dynamically, so its calls go through a minimal
    // structural type instead of an `any`.
    const model = admin[delegate] as unknown as {
      createMany(args: { data: Record<string, unknown>[] }): Promise<unknown>;
      findMany(): Promise<Record<string, unknown>[]>;
    };
    for (let i = 0; i < transformed.length; i += 200) {
      await model.createMany({ data: transformed.slice(i, i + 200) });
    }

    const targetRows = await model.findMany();
    const sourceHash = createHash("sha256").update(canonicalize(transformed)).digest("hex");
    const targetHash = createHash("sha256").update(canonicalize(targetRows)).digest("hex");
    const ok = transformed.length === targetRows.length && sourceHash === targetHash;
    if (!ok) {
      console.error(`verify ${table}: MISMATCH (${transformed.length} source / ${targetRows.length} target rows)`);
      process.exit(1);
    }
    console.log(`${table}: ${transformed.length} rows imported and verified`);
  }

  db.close();
  await admin.$disconnect();
  console.log("Import verified: every table matches the SQLite source.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Import failed:", error);
    process.exit(1);
  });
