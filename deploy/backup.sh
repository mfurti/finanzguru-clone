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
# The copy is written to a temporary file and gets its dated name only after it passed the
# integrity check; it is switched to a single-file journal so no -wal/-shm files stay next to it.
# Retention keeps the KEEP_DAYS most recent dated copies (app-YYYY-MM-DD.db) and removes their
# leftovers; copies with other names (made by hand) are never touched.
docker exec "$CONTAINER" node -e '
const fs = require("node:fs")
const Database = require("better-sqlite3")
const [stamp, keepDays] = [process.argv[1], Number(process.argv[2])]
const root = process.env.DATA_ROOT || "/data"
const dir = `${root}/backup`
const target = `${dir}/app-${stamp}.db`
const temp = `${target}.tmp`
const discard = (file) => {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) fs.rmSync(file + suffix, { force: true })
}
const retain = () => {
  const oldest = new Date(`${stamp}T00:00:00Z`)
  oldest.setUTCDate(oldest.getUTCDate() - (keepDays - 1))
  const limit = oldest.toISOString().slice(0, 10)
  for (const name of fs.readdirSync(dir)) {
    const match = /^app-(\d{4}-\d{2}-\d{2})\.db(-wal|-shm|\.tmp)?$/.exec(name)
    if (!match) continue
    if (match[1] < limit || match[2]) {
      fs.rmSync(`${dir}/${name}`, { force: true })
      console.log(`removed ${dir}/${name}`)
    }
  }
}
const copyDatabase = async () => {
  fs.mkdirSync(dir, { recursive: true })
  discard(temp)
  const db = new Database(`${root}/app.db`, { readonly: true, fileMustExist: true })
  try {
    await db.backup(temp)
  } finally {
    db.close()
  }
  const copy = new Database(temp, { fileMustExist: true })
  copy.pragma("journal_mode = DELETE")
  const result = copy.pragma("integrity_check", { simple: true })
  copy.close()
  return result
}
copyDatabase()
  .then((result) => {
    if (result !== "ok") {
      discard(temp)
      console.error(`integrity check failed: ${result}`)
      process.exit(2)
    }
    discard(target)
    fs.renameSync(temp, target)
    console.log(`backup ok: ${target}`)
    retain()
  })
  .catch((error) => {
    discard(temp)
    console.error(`backup failed: ${error.message}`)
    process.exit(1)
  })
' "$STAMP" "$KEEP_DAYS"
log "backup done"
