import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthService } from '../../src/modules/auth/auth.service'
import { createTestApp } from '../helpers/test-app'

// Documentation addresses (RFC 5737): the web container and two browsers.
const WEB = '198.51.100.7'
const CLIENT_A = '203.0.113.1'
const CLIENT_B = '203.0.113.2'

/** 015 T001: the login limit counts per client behind the proxy. */
describe('login limit behind the proxy (015)', () => {
  let app: NestFastifyApplication | undefined

  afterEach(async () => {
    await app?.close()
    app = undefined
    delete process.env.TRUST_PROXY_HOPS
  })

  const start = async (hops: string) => {
    app = await createTestApp({}, { TRUST_PROXY_HOPS: hops })
    await app.get(AuthService).setOwner('Test', 'ein-langes-test-passwort')
    return app
  }
  const wrongLogin = (target: NestFastifyApplication, forwardedFor: string) =>
    target.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: WEB,
      headers: { 'x-forwarded-for': forwardedFor },
      payload: { password: 'falsch' },
    })
  const exhaust = async (target: NestFastifyApplication, forwardedFor: string) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await wrongLogin(target, forwardedFor)).statusCode).toBe(401)
    }
    expect((await wrongLogin(target, forwardedFor)).statusCode).toBe(429)
  }

  it('one hop: each forwarded client has its own limit; a forged entry does not help', async () => {
    const running = await start('1')
    await exhaust(running, CLIENT_A)
    expect((await wrongLogin(running, CLIENT_B)).statusCode).toBe(401)
    // The client adds its own entry in front; the trusted hop still names client A.
    expect((await wrongLogin(running, `${CLIENT_B}, ${CLIENT_A}`)).statusCode).toBe(429)
  })

  it('no trusted hop: forwarded headers are ignored, the connection counts', async () => {
    const running = await start('0')
    await exhaust(running, CLIENT_A)
    expect((await wrongLogin(running, CLIENT_B)).statusCode).toBe(429)
  })
})
