/**
 * Verifies the row-level security wall against a live Postgres.
 *
 * Two tenants are seeded through the owner connection; every read and write
 * goes through the app's restricted role (DATABASE_URL). Run with the dev
 * database up:
 *
 *   pnpm test:rls
 *
 * Exits non-zero if any cross-tenant read or write succeeds.
 */
import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import { PrismaClient } from "../generated/client";
import { runWithDbContext } from "../lib/db-context";
import { prisma } from "../lib/prisma";

const adminUrl = process.env.DATABASE_ADMIN_URL;
if (!adminUrl) {
  console.error("DATABASE_ADMIN_URL is required to seed and clean up.");
  process.exit(1);
}
const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: adminUrl }) });

const marker = `rls-test-${Date.now()}`;

async function main() {
  const tenantA = await admin.tenant.create({ data: { name: `${marker} A`, slug: `${marker}-a` } });
  const tenantB = await admin.tenant.create({ data: { name: `${marker} B`, slug: `${marker}-b` } });
  const jobA = await admin.job.create({ data: { tenantId: tenantA.id, slug: `${marker}-a`, title: "A job", description: "A" } });
  const jobB = await admin.job.create({ data: { tenantId: tenantB.id, slug: `${marker}-b`, title: "B job", description: "B" } });
  assert.notEqual(jobA.id, jobB.id);

  try {
    // Without any context: no tenant rows are visible.
    assert.equal(await prisma.job.count(), 0, "jobs were readable without a tenant context");

    // Tenant A sees exactly its own job.
    const seen = await runWithDbContext({ tenantId: tenantA.id }, () =>
      prisma.job.findMany({ select: { id: true, tenantId: true } }),
    );
    assert.equal(seen.length, 1, `tenant A saw ${seen.length} jobs, expected 1`);
    assert.equal(seen[0].tenantId, tenantA.id);

    // Tenant A cannot change tenant B's job: the row is invisible, so the
    // update affects nothing and Prisma reports the record as missing.
    await assert.rejects(
      () =>
        runWithDbContext({ tenantId: tenantA.id }, () =>
          prisma.job.update({ where: { id: jobB.id }, data: { title: "hijacked" } }),
        ),
      (error: unknown) => (error as { code?: string }).code === "P2025",
      "tenant A could update tenant B's job",
    );
    const stillB = await admin.job.findUnique({ where: { id: jobB.id }, select: { title: true } });
    assert.equal(stillB?.title, "B job", "tenant B's job was modified");

    // Tenant A cannot create an application that belongs to tenant B: the
    // WITH CHECK clause rejects the insert.
    await assert.rejects(
      () =>
        runWithDbContext({ tenantId: tenantA.id }, () =>
          prisma.application.create({
            data: {
              tenantId: tenantB.id,
              name: "Intruder",
              email: "intruder@example.com",
              resumePath: "/api/uploads/none.pdf",
              resumeText: "",
              consentGiven: true,
              consentAt: new Date(),
              privacyPolicyVersion: "1",
              jobId: jobB.id,
            },
          }),
        ),
      undefined,
      "tenant A could insert an application into tenant B",
    );

    // Membership is user-scoped: a context with only a tenant GUC does not
    // read another user's membership.
    const membershipsSeen = await runWithDbContext({ tenantId: tenantA.id }, () =>
      prisma.membership.findMany(),
    );
    assert.equal(membershipsSeen.length, 0, "memberships were readable without a user context");

    // The narrow bypass sees everything the owner sees — and is set only by
    // server-side code, never from user input.
    assert.equal(
      await runWithDbContext({ bypass: true }, () => prisma.job.count()),
      await admin.job.count(),
      "bypassed count differs from the owner's count",
    );

    console.log("RLS verified: reads, writes and WITH CHECK all isolate tenants.");
  } finally {
    await admin.job.deleteMany({ where: { tenantId: { in: [tenantA.id, tenantB.id] } } });
    await admin.tenant.deleteMany({ where: { id: { in: [tenantA.id, tenantB.id] } } });
    await admin.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("RLS test FAILED:", error);
    process.exit(1);
  });
