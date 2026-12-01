#!/bin/sh
# Consistent copy of the Vermögenskompass database while the app runs (015 T008).
# Uses SQLite's online backup inside the API container, checks the copy and keeps KEEP_DAYS days.
# Copies land in <DATA_DIR>/backup/app-YYYY-MM-DD.db (same folder as the database).
#   ./backup.sh                      # once by hand
#   cron (after the owner's OK):     30 3 * * * /path/to/stack/backup.sh >> /var/log/finance-backup.log 2>&1
# Exit codes: 0 ok or skipped (restore pending), 1 container not running or backup failed,
# 2 the copy failed the integrity check.
set -eu

CONTAINER="${FINANCE_API_CONTAINER:-finance-api}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP="$(date +%F)"

log() { echo "$(date '+%F %T') $*"; }

if [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || true)" != "true" ]; then
  log "backup failed: container $CONTAINER is not running"
  exit 1
fi

# A staged restore replaces the database on the next start: do not copy in between.
if docker exec "$CONTAINER" test -e /data/restore/READY; then
  log "backup skipped: a restore is waiting for the next start"
  exit 0
fi

# better-sqlite3 is part of the API image; the script runs in /app where it resolves.
docker exec "$CONTAINER" node -e '
const fs = require("node:fs")
const Database = require("better-sqlite3")
const root = process.env.DATA_ROOT || "/data"
const target = `${root}/backup/app-${process.argv[1]}.db`
fs.mkdirSync(`${root}/backup`, { recursive: true })
const db = new Database(`${root}/app.db`, { readonly: true, fileMustExist: true })
db.backup(target)
  .then(() => {
    db.close()
    const copy = new Database(target, { readonly: true })
    const result = copy.pragma("integrity_check", { simple: true })
    copy.close()
    if (result !== "ok") {
      console.error(`integrity check failed: ${result}`)
      process.exit(2)
    }
    console.log(`backup ok: ${target}`)
  })
  .catch((error) => {
    console.error(`backup failed: ${error.message}`)
    process.exit(1)
  })
' "$STAMP"

# Retention: copies older than KEEP_DAYS days go.
docker exec "$CONTAINER" find /data/backup -name 'app-*.db' -mtime "+$((KEEP_DAYS - 1))" -print -delete
log "backup done"
