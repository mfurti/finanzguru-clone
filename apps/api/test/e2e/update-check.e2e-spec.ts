import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AboutDto, UpdateInfo } from '@finance/shared'
import { afterEach, describe, expect, it } from 'vitest'
import { loginCookie } from '../helpers/auth'
import { createTestApp } from '../helpers/test-app'

/** 016 T014: update check in Über die App, with the release source faked (no network). */
const release = {
  version: '0.16.1',
  publishedAt: '2026-12-10T18:00:00Z',
  url: 'https://github.com/owner/project/releases/tag/v0.16.1',
}

describe('update check routes (016 US3)', () => {
  let app: NestFastifyApplication | undefined

  afterEach(async () => {
    await app?.close()
    app = undefined
    delete process.env.UPDATE_CHECK_FAKE_RELEASE
    delete process.env.APP_VERSION
  })

  async function start(fake: string, running = '0.16.0') {
    process.env.APP_VERSION = running
    app = await createTestApp({}, { UPDATE_CHECK_FAKE_RELEASE: fake })
    const cookie = await loginCookie(app)
    const call = async (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) =>
      app!.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) })
    return { call }
  }

  it('needs the owner session', async () => {
    app = await createTestApp({}, { UPDATE_CHECK_FAKE_RELEASE: JSON.stringify(release) })
    expect((await app.inject({ method: 'POST', url: '/api/about/update-check' })).statusCode).toBe(
      401,
    )
  })

  it('is unknown before the first check, then reports the newer release', async () => {
    const { call } = await start(JSON.stringify(release))
    expect((await call('GET', '/api/about')).json<AboutDto>().update).toMatchObject({
      status: 'unknown',
      latest: null,
      running: '0.16.0',
    })
    const checked = await call('POST', '/api/about/update-check')
    expect(checked.statusCode).toBe(200)
    expect(checked.json<UpdateInfo>()).toMatchObject({ status: 'available', latest: release })
    expect((await call('GET', '/api/about')).json<AboutDto>().update.status).toBe('available')
  })

  it('reports current when the running version is the newest', async () => {
    const { call } = await start(JSON.stringify(release), '0.16.1')
    expect((await call('POST', '/api/about/update-check')).json<UpdateInfo>().status).toBe(
      'current',
    )
  })

  it('a local build is a development build', async () => {
    const { call } = await start(JSON.stringify(release), '0.0.0')
    expect((await call('POST', '/api/about/update-check')).json<UpdateInfo>().status).toBe(
      'development',
    )
  })

  it('a failing source answers 200 with failed, never an error', async () => {
    const { call } = await start('fail')
    const response = await call('POST', '/api/about/update-check')
    expect(response.statusCode).toBe(200)
    expect(response.json<UpdateInfo>()).toMatchObject({ failed: true, status: 'unknown' })
  })

  it('409 while switched off, and the dismissed hint is remembered', async () => {
    const { call } = await start(JSON.stringify(release))
    await call('POST', '/api/about/update-check')
    expect(
      (await call('PATCH', '/api/settings', { updateHintDismissed: '0.16.1' })).statusCode,
    ).toBe(200)
    expect((await call('GET', '/api/about')).json<AboutDto>().update.hintDismissed).toBe(true)
    expect((await call('PATCH', '/api/settings', { updateHintDismissed: 'v1' })).statusCode).toBe(
      400,
    )

    expect((await call('PATCH', '/api/settings', { updateCheck: false })).statusCode).toBe(200)
    const off = await call('POST', '/api/about/update-check')
    expect(off.statusCode).toBe(409)
    expect(off.json<{ statusMessage: string }>().statusMessage).toBe(
      'Update-Prüfung ist ausgeschaltet',
    )
    expect((await call('GET', '/api/about')).json<AboutDto>().update.status).toBe('off')
  })
})
