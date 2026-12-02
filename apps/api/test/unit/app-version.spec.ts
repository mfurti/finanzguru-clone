import { afterEach, describe, expect, it } from 'vitest'
import { appVersion } from '../../src/common/app-version'

/** Version shown in Über die App and compared by the update check (016 T002). */
describe('appVersion', () => {
  const original = process.env.APP_VERSION

  afterEach(() => {
    if (original === undefined) delete process.env.APP_VERSION
    else process.env.APP_VERSION = original
  })

  it('returns the release version the image was built with', () => {
    process.env.APP_VERSION = '0.16.0'
    expect(appVersion()).toBe('0.16.0')
  })

  it('falls back to the package version for local builds', () => {
    delete process.env.APP_VERSION
    expect(appVersion()).toBe('0.0.0')
  })
})
