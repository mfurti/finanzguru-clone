import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

/**
 * deploy/backup.sh (015 T008): the backup step it runs inside the API container, run here
 * against a temporary data folder.
 */
const script = readFileSync(join(__dirname, '../../../../deploy/backup.sh'), 'utf8')
const backupJs = /node -e '([\s\S]*?)' "\$STAMP"/.exec(script)?.[1]

describe('deploy/backup.sh (015)', () => {
  it('is written with LF line endings so the server shell can run it', () => {
    expect(script.includes('\r')).toBe(false)
    expect(script.startsWith('#!/bin/sh\n')).toBe(true)
  })

  it('copies the database consistently and checks the copy', () => {
    expect(backupJs).toBeDefined()
    const root = mkdtempSync(join(tmpdir(), 'backup-script-'))
    mkdirSync(root, { recursive: true })
    const db = new Database(join(root, 'app.db'))
    db.pragma('journal_mode = WAL')
    db.exec('CREATE TABLE t (v INTEGER); INSERT INTO t VALUES (1), (2), (3);')
    // The app keeps the database open while the copy runs.
    const result = spawnSync(process.execPath, ['-e', backupJs!, '2026-12-01'], {
      cwd: join(__dirname, '../..'),
      env: { ...process.env, DATA_ROOT: root },
      encoding: 'utf8',
    })
    db.close()
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
    const copyPath = join(root, 'backup', 'app-2026-12-01.db')
    expect(existsSync(copyPath)).toBe(true)
    const copy = new Database(copyPath, { readonly: true })
    expect(copy.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 3 })
    copy.close()
  })
})
