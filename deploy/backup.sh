#!/usr/bin/env bash
# Daily Postgres dump, kept for 14 days. Runs as root (`sudo -n` from ops's cron):
# data/ belongs to the container user, which ops cannot write to.
# Uploads are plain files in ./uploads and are backed up separately.
# Restore: gunzip -c pg-<stamp>.sql.gz | docker compose exec -T db psql -U talentio -d talentio
set -euo pipefail
umask 077
cd "$(dirname "$0")"
stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p data/backups
docker compose exec -T db pg_dump -U talentio talentio | gzip > "data/backups/pg-$stamp.sql.gz"
find data/backups -name 'pg-*.sql.gz' -mtime +14 -delete
echo "backup ok: data/backups/pg-$stamp.sql.gz"
