/**
 * Seeds the database with an initial admin account, sample job, and email templates.
 * Run with: npx tsx scripts/seed.ts
 *
 * Credentials are read from env vars:
 *   SEED_ADMIN_EMAIL        (default: admin@talentio.cloud)
 *   SEED_ADMIN_PASSWORD     (required)
 */
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { PrismaClient } from "../generated/client";
import { DEFAULT_EMAIL_TEMPLATES } from "../lib/email-templates";

const connectionString =
  process.env.DATABASE_ADMIN_URL ??
  process.env.DATABASE_URL ??
  "postgres://talentio:talentio@localhost:5433/talentio";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const DEFAULT_TENANT = {
  id: "tenant_default",
  name: "Default Organization",
  slug: "default",
};

async function main() {
  // --- Tenant ---
  // A fresh install needs somewhere to put its data. The slug becomes part of
  // every public job URL, so it is worth changing in SEED_TENANT_SLUG.
  const tenantSlug = process.env.SEED_TENANT_SLUG?.trim() || DEFAULT_TENANT.slug;
  const tenantName = process.env.SEED_TENANT_NAME?.trim() || DEFAULT_TENANT.name;

  let tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: { id: "tenant_default", name: tenantName, slug: tenantSlug },
    });
    console.log(`✅ Seeded tenant:         ${tenant.name} (/t/${tenant.slug})`);
  }

  // --- Admin ---
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@talentio.cloud";
  const adminRaw = process.env.SEED_ADMIN_PASSWORD;
  if (!adminRaw) {
    console.error("❌ SEED_ADMIN_PASSWORD env var is required. Add it to your .env file.");
    process.exit(1);
  }
  // Seed runs on every container start (SEED_ON_START), so never overwrite or recreate existing data
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existingAdmin) {
    // The account exists; make sure it is an admin of this tenant without
    // touching the password.
    const membership = await prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: existingAdmin.id } },
      select: { id: true, role: true },
    });
    if (!membership) {
      await prisma.membership.create({
        data: { tenantId: tenant.id, userId: existingAdmin.id, role: "ADMIN" },
      });
      console.log(`─ Added existing admin to tenant: ${adminEmail}`);
    } else if (membership.role !== "ADMIN") {
      await prisma.membership.update({
        where: { id: membership.id },
        data: { role: "ADMIN" },
      });
      console.log(`─ Promoted to admin in tenant:    ${adminEmail}`);
    } else {
      console.log(`─ Admin user exists, skipping admin and sample job: ${adminEmail}`);
    }
  } else {
    const adminPassword = await bcrypt.hash(adminRaw, 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        password: adminPassword,
        role: "ADMIN",
        memberships: { create: { tenantId: tenant.id, role: "ADMIN" } },
      },
    });
    console.log(`✅ Seeded admin user:     ${adminEmail}`);
  }

  // --- Dummy job listing (fresh install only, so a deleted sample job stays deleted) ---
  if (!existingAdmin) {
    await prisma.job.create({
      data: {
        id: "seed-job-ux-ui-designer",
        tenantId: tenant.id,
        slug: "ux-ui-designer",
        title: "UX/UI Designer",
        description: `We are looking for a talented UX/UI Designer to join our growing team.

**Responsibilities:**
- Design intuitive and visually compelling user interfaces for web and mobile products
- Conduct user research, usability testing, and analyse feedback to iterate on designs
- Create wireframes, prototypes, and high-fidelity mockups using Figma or similar tools
- Collaborate with product managers and engineers to ensure designs are implemented accurately
- Maintain and evolve our design system and style guides

**Requirements:**
- 2+ years of experience in UX/UI design
- Proficiency in Figma (or Sketch / Adobe XD)
- Strong portfolio demonstrating end-to-end design process
- Solid understanding of accessibility standards (WCAG)
- Excellent communication and collaboration skills

**Nice to have:**
- Experience with motion design or micro-interactions
- Familiarity with front-end technologies (HTML/CSS/React)`,
        location: "Remote",
        isActive: true,
        requirements: {
          create: [
            {
              text: "2+ years of UX/UI design experience",
              kind: "MUST",
              interpretation:
                "Has owned design work in a product team, not only coursework.",
              order: 0,
            },
            {
              text: "Proficiency in Figma",
              kind: "MUST",
              interpretation: "Can produce wireframes, prototypes and final UI.",
              order: 1,
            },
            {
              text: "A portfolio that shows end-to-end process",
              kind: "MUST",
              interpretation:
                "The portfolio explains research, decisions and the outcome.",
              order: 2,
            },
            {
              text: "Accessibility experience (WCAG)",
              kind: "NICE",
              interpretation: "Has worked to WCAG or similar standards.",
              order: 3,
            },
            {
              text: "Comfortable working remotely in EU time zones",
              kind: "MUST",
              isCondition: true,
              conditionText:
                "Are you comfortable working remotely in EU time zones?",
              order: 4,
            },
          ],
        },
      },
    });
    console.log("✅ Seeded job listing:    UX/UI Designer");
  }

  // --- Email templates ---
  const templates = DEFAULT_EMAIL_TEMPLATES;

  for (const t of templates) {
    await prisma.emailTemplate.upsert({
      where: { tenantId_type: { tenantId: tenant.id, type: t.type } },
      update: {},
      create: { tenantId: tenant.id, type: t.type, subject: t.subject, body: t.body },
    });
  }
  console.log("✅ Seeded email templates: APPLIED, SHORTLISTED, REJECTED, ACCEPTED, DATA_RETENTION_WARNING");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
