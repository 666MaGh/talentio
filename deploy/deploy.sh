#!/usr/bin/env bash
# Ships the current source to the server, rebuilds the image and restarts.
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
  --exclude deploy --exclude tsconfig.tsbuildinfo \
  ./ "$HOST:$DIR/src/"
rsync -az deploy/compose.yaml deploy/backup.sh "$HOST:$DIR/"

# The image that was running stays as talentio:previous for a rollback, and only
# talentio's own older one is removed: the server is shared, so never prune Docker.
ssh "$HOST" "cd $DIR && bash -s" <<'REMOTE'
set -euo pipefail
older=$(docker image inspect -f '{{.Id}}' talentio:previous 2>/dev/null || true)
if docker image inspect talentio:current >/dev/null 2>&1; then
  docker tag talentio:current talentio:previous
fi
docker compose up -d --build </dev/null
if [ -n "$older" ] && [ "$older" != "$(docker image inspect -f '{{.Id}}' talentio:previous)" ]; then
  docker rmi "$older" || true
fi
REMOTE
echo "deployed. check: curl -sI https://talentio.cloud/login | head -1"
