#!/usr/bin/env bash
# Consistent SQLite snapshot (safe while the app runs), kept for 14 days.
# Run daily from cron on the server. Uploads are plain files in ./uploads.
set -euo pipefail
cd "$(dirname "$0")"
stamp=$(date +%Y%m%d-%H%M%S)
docker exec talentio-app node -e "
  const db = require('better-sqlite3')('/data/app.db', { readonly: true });
  db.backup('/data/backups/app-$stamp.db').then(() => process.exit(0));
"
# data/ belongs to the container user, so prune from inside it.
docker exec talentio-app find /data/backups -name 'app-*.db' -mtime +14 -delete
echo "backup ok: data/backups/app-$stamp.db"
