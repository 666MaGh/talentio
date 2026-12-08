import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'schema/schema.prisma',
  datasource: {
    // Migrations and seeds run as the database owner; the app itself connects
    // as the restricted talentio_app role (see schema/rls.sql).
    url: process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL ?? '',
  },
});
