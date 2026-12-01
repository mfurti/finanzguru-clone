import { ConfigService } from '@nestjs/config'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { DataSourceDto } from '@finance/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CryptoService } from '../../src/common/crypto.service'
import { DB } from '../../src/database/database.constants'
import type { AppDatabase } from '../../src/database/drizzle.module'
import { dataSource } from '../../src/database/schema'
import {
  BANK_SOURCE_ID,
  EnableBankingConnectionService,
} from '../../src/modules/sources/enable-banking/enable-banking-connection.service'
import {
  SCALABLE_SOURCE_ID,
  ScalableCredentialStore,
} from '../../src/modules/sources/scalable-mcp/credential-store'
import { loginCookie } from '../helpers/auth'
import { createTestApp } from '../helpers/test-app'

/** 015 T002: credentials from a backup encrypted with another key ask for a reconnect. */
describe('credentials encrypted with another key (015)', () => {
  let app: NestFastifyApplication
  let cookie: string
  let db: AppDatabase

  beforeAll(async () => {
    app = await createTestApp()
    cookie = await loginCookie(app)
    db = app.get<AppDatabase>(DB)
    const otherKey = new CryptoService(
      new ConfigService({ API_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64') }),
    )
    for (const [id, kind, name] of [
      [SCALABLE_SOURCE_ID, 'scalable_mcp', 'Scalable Capital'],
      [BANK_SOURCE_ID, 'enable_banking', 'Bankkonto'],
    ] as const) {
      db.insert(dataSource)
        .values({
          id,
          kind,
          status: 'active',
          displayName: name,
          encryptedCredentials: otherKey.encryptJson({ tokens: { access_token: 'alt' } }),
        })
        .onConflictDoUpdate({
          target: dataSource.id,
          set: {
            status: 'active',
            encryptedCredentials: otherKey.encryptJson({ tokens: { access_token: 'alt' } }),
          },
        })
        .run()
    }
  })

  afterAll(async () => {
    await app?.close()
  })

  it('loading them yields no credentials and marks the source for reconnecting', () => {
    expect(app.get(ScalableCredentialStore).load()).toEqual({})
    const row = db.select().from(dataSource).where(eq(dataSource.id, SCALABLE_SOURCE_ID)).get()
    expect(row?.status).toBe('needs_reauth')
    // Nothing is deleted until the owner connects again.
    expect(row?.encryptedCredentials).not.toBeNull()
  })

  it('the Datenquellen list still loads; the start check marks the bank too', async () => {
    // A restore always restarts the app: the start check runs then.
    app.get(EnableBankingConnectionService).checkStoredCredentials()
    const response = await app.inject({ method: 'GET', url: '/api/sources', headers: { cookie } })
    expect(response.statusCode).toBe(200)
    const sources = response.json<DataSourceDto[]>()
    expect(sources.find((s) => s.id === SCALABLE_SOURCE_ID)?.status).toBe('needs_reauth')
    expect(sources.find((s) => s.id === BANK_SOURCE_ID)?.status).toBe('consent_expired')
  })
})
