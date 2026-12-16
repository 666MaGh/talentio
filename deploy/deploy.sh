#!/usr/bin/env bash
# Ships the current source to the server, builds the image and swaps the app
# over in a safe order: build first, stop the app, start the database, run
# migrations and policies, import the SQLite data once, then start the app.
# Usage: deploy/deploy.sh [user@host]      (default below)
set -euo pipefail
HOST="${1:-ops@103.177.248.216}"
DIR=/opt/talentio
cd "$(dirname "$0")/.."

rsync -az --delete \
  --exclude .git --exclude .claude --exclude .agents --exclude .husky \
  --exclude node_modules --exclude .next --exclude generated \
  --exclude 'dev.db*' --exclude '*.db' --exclude '.env' --exclude '.env.*' \
  --exclude private --exclude public/uploads --exclude landing-page \
  --exclude tt-norms-pro-cufonfonts \
  --exclude deploy --exclude tsconfig.tsbuildinfo \
  ./ "$HOST:$DIR/src/"
rsync -az deploy/compose.yaml deploy/backup.sh "$HOST:$DIR/"

# The image that was running stays as talentio:previous for a rollback, and
# only talentio's own older one is removed: the server is shared, so never
# prune Docker. The build runs before anything is stopped (builds can be slow
# under load; the running app is untouched meanwhile).
ssh "$HOST" "cd $DIR && bash -s" <<'REMOTE'
set -euo pipefail

docker build -t talentio:next ./src
older=$(docker image inspect -f '{{.Id}}' talentio:previous 2>/dev/null || true)
if docker image inspect talentio:current >/dev/null 2>&1; then
  docker tag talentio:current talentio:previous
fi
docker tag talentio:next talentio:current
docker rmi talentio:next || true
if [ -n "$older" ] && [ "$older" != "$(docker image inspect -f '{{.Id}}' talentio:previous)" ]; then
  docker rmi "$older" || true
fi

docker compose stop app || true
docker compose up -d db
for i in $(seq 1 30); do
  if docker exec talentio-db pg_isready -U talentio -d talentio >/dev/null 2>&1; then break; fi
  if [ "$i" = 30 ]; then echo "database did not become healthy"; exit 1; fi
  sleep 2
done

# This script arrives on stdin, and `compose run` reads stdin: without
# </dev/null it swallows the remaining lines and the app is never started.
docker compose run --rm --no-deps --entrypoint sh app -c "npx prisma migrate deploy" </dev/null
docker compose run --rm --no-deps --entrypoint sh app -c "./node_modules/.bin/tsx scripts/apply-rls.ts" </dev/null

# One-time import of the SQLite data. Marker file keeps it idempotent; it is
# written inside the container because /data belongs to the container user.
if [ ! -f data/.pg-import-done ]; then
  echo "→ importing SQLite data into Postgres…"
  docker compose run --rm --no-deps -e SQLITE_PATH=/data/app.db --entrypoint sh app -c '
    if node -e "require(\"node:sqlite\")" >/dev/null 2>&1; then
      ./node_modules/.bin/tsx scripts/migrate-sqlite-to-pg.ts
    else
      NODE_OPTIONS=--experimental-sqlite ./node_modules/.bin/tsx scripts/migrate-sqlite-to-pg.ts
    fi
    touch /data/.pg-import-done
  ' </dev/null
fi

docker compose up -d --force-recreate --no-deps app

# The swap must be real: verify the running container uses the image this
# deploy built, so a silent compose no-op cannot ship the old build.
running=$(docker inspect talentio-app --format '{{.Image}}' | cut -c8-19)
expected=$(docker image inspect talentio:current --format '{{.Id}}' | cut -c8-19)
if [ "$running" != "$expected" ]; then
  echo "ERROR: talentio-app runs ${running:-nothing}, expected $expected"
  exit 1
fi
REMOTE
echo "deployed. check: curl -sI https://talentio.cloud/login | head -1"
