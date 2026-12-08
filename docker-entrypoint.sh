#!/bin/sh
set -e

if [ -z "$AUTH_SECRET" ]; then
	echo "❌ AUTH_SECRET is required." >&2
	exit 1
fi

# Inngest is optional. When INNGEST_EVENT_KEY is set the durable pipeline is
# used; when it is empty the app runs the evaluation in-process instead
# (see app/api/candidates/route.ts). Only the signing key is conditional on the
# event key being present, because it is meaningless on its own.
if [ -n "${INNGEST_EVENT_KEY:-}" ] && [ -z "${INNGEST_SIGNING_KEY:-}" ]; then
	echo "❌ INNGEST_SIGNING_KEY is required when INNGEST_EVENT_KEY is set." >&2
	exit 1
fi

if [ -n "${INNGEST_EVENT_KEY:-}" ]; then
	echo "→ Inngest enabled (durable pipeline)…"
else
	echo "→ Inngest not configured — using in-process evaluation…"
fi

echo "→ Running database migrations…"
npx prisma migrate deploy

# Roles, grants and row-level-security policies. Idempotent; the app's boot
# guard refuses to serve without them, so this must succeed first.
./node_modules/.bin/tsx scripts/apply-rls.ts

if [ "${SEED_ON_START:-false}" = "true" ]; then
	if [ -z "$SEED_ADMIN_PASSWORD" ]; then
		echo "❌ SEED_ADMIN_PASSWORD is required when SEED_ON_START=true." >&2
		exit 1
	fi

	echo "→ Seeding database…"
	./node_modules/.bin/tsx scripts/seed.ts
	./node_modules/.bin/tsx scripts/seed-demo.ts
else
	echo "→ Skipping seed (set SEED_ON_START=true for first-time bootstrap)…"
fi

echo "→ Starting Next.js…"
exec node server.js
