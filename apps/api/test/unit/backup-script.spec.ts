import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

/**
 * deploy/backup.sh (015 T008, T013): the backup step it runs inside the API container, run here
 * against a temporary data folder.
 */
const script = readFileSync(join(__dirname, '../../../../deploy/backup.sh'), 'utf8')
const backupJs = /node -e '([\s\S]*?)' "\$STAMP" "\$KEEP_DAYS"/.exec(script)?.[1]

/** Data folder with a WAL database the "app" keeps open while the copy runs. */
function dataFolder(): { root: string; db: Database.Database } {
  const root = mkdtempSync(join(tmpdir(), 'backup-script-'))
  const db = new Database(join(root, 'app.db'))
  db.pragma('journal_mode = WAL')
  db.exec('CREATE TABLE t (v INTEGER); INSERT INTO t VALUES (1), (2), (3);')
  return { root, db }
}

function run(root: string, stamp: string, keepDays = 7) {
  return spawnSync(process.execPath, ['-e', backupJs!, stamp, String(keepDays)], {
    cwd: join(__dirname, '../..'),
    env: { ...process.env, DATA_ROOT: root },
    encoding: 'utf8',
  })
}

describe('deploy/backup.sh (015)', () => {
  it('is written with LF line endings so the server shell can run it', () => {
    expect(script.includes('\r')).toBe(false)
    expect(script.startsWith('#!/bin/sh\n')).toBe(true)
    expect(backupJs).toBeDefined()
  })

  it('copies the database consistently into a single file and checks the copy', () => {
    const { root, db } = dataFolder()
    const result = run(root, '2026-12-01')
    db.close()
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
    // No temporary file, no -wal/-shm next to the copy.
    expect(readdirSync(join(root, 'backup'))).toEqual(['app-2026-12-01.db'])
    const copy = new Database(join(root, 'backup', 'app-2026-12-01.db'), { readonly: true })
    expect(copy.pragma('journal_mode', { simple: true })).toBe('delete')
    expect(copy.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 3 })
    copy.close()
  })

  it('keeps the most recent dated copies and never touches copies made by hand', () => {
    const { root, db } = dataFolder()
    const dir = join(root, 'backup')
    mkdirSync(dir)
    const present = [
      'app-2026-11-24.db', // 8 days before the run: removed
      'app-2026-11-24.db-shm',
      'app-2026-11-25.db', // 7th day kept with KEEP_DAYS=7
      'app-2026-11-25.db-shm', // leftover of an older script version: removed
      'app-2026-11-25.db-wal',
      'app-2026-11-30.db.tmp', // interrupted run: removed
      'app-before-update-2026-11-01.db', // made by hand: kept
      'notes.txt',
    ]
    for (const name of present) writeFileSync(join(dir, name), 'x')
    const result = run(root, '2026-12-01')
    db.close()
    expect(result.status).toBe(0)
    expect(readdirSync(dir).sort()).toEqual([
      'app-2026-11-25.db',
      'app-2026-12-01.db',
      'app-before-update-2026-11-01.db',
      'notes.txt',
    ])
  })

  it('leaves no copy behind when the backup fails', () => {
    const root = mkdtempSync(join(tmpdir(), 'backup-script-'))
    const result = run(root, '2026-12-01')
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/backup failed/)
    expect(existsSync(join(root, 'backup', 'app-2026-12-01.db'))).toBe(false)
    expect(readdirSync(join(root, 'backup'))).toEqual([])
  })
})
