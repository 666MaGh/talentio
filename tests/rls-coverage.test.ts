import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import path from "node:path";

/**
 * The row-level-security wall must cover every table.
 *
 * This test parses schema/schema.prisma and deploy/rls.sql and fails the
 * build when a table exists without a policy of the right class, so a new
 * model cannot silently grow a hole in the isolation wall. It reads files
 * only — it never touches a database.
 */

const repoRoot = process.cwd();
const schemaPath = path.join(repoRoot, "schema", "schema.prisma");
const rlsPath = path.join(repoRoot, "deploy", "rls.sql");

type Table = { name: string; hasTenantId: boolean; hasUserId: boolean };

function parseSchema(source: string): Table[] {
  const tables: Table[] = [];
  const modelBlock = /model\s+(\w+)\s*\{([^}]*)\}/g;
  for (const match of source.matchAll(modelBlock)) {
    const model = match[1];
    const body = match[2];
    const mapped = body.match(/@@map\("([^"]+)"\)/);
    tables.push({
      name: mapped ? mapped[1] : model,
      hasTenantId: /^\s*tenantId\s/m.test(body),
      hasUserId: /^\s*userId\s/m.test(body),
    });
  }
  return tables;
}

function parseRls(source: string) {
  const policies = new Map<string, Set<string>>();
  for (const match of source.matchAll(/CREATE POLICY (\w+) ON "([^"]+)"/g)) {
    const set = policies.get(match[2]) ?? new Set<string>();
    set.add(match[1]);
    policies.set(match[2], set);
  }
  const enabled = new Set(
    [...source.matchAll(/ALTER TABLE "([^"]+)" ENABLE ROW LEVEL SECURITY/g)].map((m) => m[1]),
  );
  const forced = new Set(
    [...source.matchAll(/ALTER TABLE "([^"]+)" FORCE ROW LEVEL SECURITY/g)].map((m) => m[1]),
  );
  return { policies, enabled, forced };
}

// These models carry a userId but are read by credential id during login,
// before any user context exists; their credentials are 128-bit random and
// the challenges are single-use (see the comment in deploy/rls.sql).
const GLOBAL_USER_ID_EXCEPTIONS = new Set(["Passkey", "PasskeyChallenge"]);

const schemaSource = readFileSync(schemaPath, "utf8");
const rlsSource = readFileSync(rlsPath, "utf8");
const tables = parseSchema(schemaSource);
const rls = parseRls(rlsSource);

test("every model with a tenantId has a tenant_isolation policy", () => {
  const missing = tables
    .filter((t) => t.hasTenantId)
    .filter((t) => {
      const policies = rls.policies.get(t.name) ?? new Set<string>();
      // A table with its own userId is user-scoped instead: Membership's
      // policy carries the tenant predicate as an alternative clause.
      const acceptable =
        policies.has("tenant_isolation") ||
        (t.hasUserId && policies.has("membership_isolation"));
      return !acceptable;
    })
    .map((t) => t.name);
  assert.deepEqual(missing, [], "tables with tenantId but no tenant_isolation policy");
});

test("every model with a userId is user-scoped or an explicit global exception", () => {
  const missing = tables
    .filter((t) => t.hasUserId && !GLOBAL_USER_ID_EXCEPTIONS.has(t.name))
    .filter((t) => !(rls.policies.get(t.name) ?? new Set()).has("membership_isolation"))
    .map((t) => t.name);
  assert.deepEqual(missing, [], "tables with userId but no membership_isolation policy");

  for (const name of GLOBAL_USER_ID_EXCEPTIONS) {
    assert.ok(
      (rls.policies.get(name) ?? new Set()).has("class_global"),
      `${name} is listed as a global exception but has no class_global policy`,
    );
  }
});

test("every table with a policy is RLS-enabled and forced", () => {
  const unenabled = [...rls.policies.keys()].filter((t) => !rls.enabled.has(t));
  const unforced = [...rls.policies.keys()].filter((t) => !rls.forced.has(t));
  assert.deepEqual(unenabled, [], "policies on tables without ENABLE ROW LEVEL SECURITY");
  assert.deepEqual(unforced, [], "policies on tables without FORCE ROW LEVEL SECURITY");
});

test("every table named in rls.sql exists in the schema", () => {
  const schemaTables = new Set(tables.map((t) => t.name));
  const orphaned = [...rls.policies.keys()].filter((t) => !schemaTables.has(t));
  assert.deepEqual(orphaned, [], "policies for tables the schema does not define");
});

test("every schema table has at least one policy — a new table must state its class", () => {
  const unclassified = tables
    .filter((t) => (rls.policies.get(t.name) ?? new Set()).size === 0)
    .map((t) => t.name);
  assert.deepEqual(
    unclassified,
    [],
    "tables without any policy in deploy/rls.sql — decide the isolation class and add a policy",
  );
});
