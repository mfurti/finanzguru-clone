// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CSP, OFFLINE_PAGE, pwaHead, pwaOptions, securityHeaders } from '../app-shell.config'

describe('installable app configuration (016 T005)', () => {
  it('manifest names the app, opens standalone at the root and has its icons', () => {
    const manifest = pwaOptions.manifest
    expect(manifest).toBeTruthy()
    if (!manifest) return
    expect(manifest.name).toBe('Vermögenskompass')
    expect(manifest.short_name).toBe('Kompass')
    expect(manifest.lang).toBe('de')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons?.some((icon) => icon.sizes === '512x512')).toBe(true)
    expect(manifest.icons?.some((icon) => icon.purpose === 'maskable')).toBe(true)
  })

  it('lists every precached file once (duplicates make the service worker fail)', () => {
    expect(pwaOptions.includeAssets).toBeUndefined()
  })

  it('asks before switching versions instead of reloading by itself', () => {
    expect(pwaOptions.registerType).toBe('prompt')
  })

  it('keeps only the app shell: no app pages, no /api, pages network-only', () => {
    const generate = pwaOptions.generateSW
    expect(generate?.navigateFallback).toBeNull()
    const patterns = generate?.globPatterns ?? []
    expect(patterns).toContain(OFFLINE_PAGE)
    for (const pattern of patterns.filter((entry) => entry !== OFFLINE_PAGE)) {
      expect(pattern).not.toMatch(/html|api|json/)
    }
    const rules = generate?.runtimeCaching ?? []
    expect(rules).toHaveLength(1)
    const [rule] = rules
    expect(rule?.handler).toBe('NetworkOnly')
    expect(rule?.options?.cacheName).toBeUndefined()
    expect(rule?.options?.precacheFallback?.fallbackURL).toBe(OFFLINE_PAGE)
    const match = rule?.urlPattern as (input: { request: { mode: string } }) => boolean
    expect(match({ request: { mode: 'navigate' } })).toBe(true)
    expect(match({ request: { mode: 'cors' } })).toBe(false)
  })

  it('keeps precache addresses unchanged so offline.html stays reachable', async () => {
    const [transform] = pwaOptions.generateSW?.manifestTransforms ?? []
    const entries = [{ url: 'offline.html', revision: 'r', size: 1 }]
    expect(await transform!(entries)).toEqual({ manifest: entries, warnings: [] })
  })

  it('allows the service worker and manifest from this host only', () => {
    expect(CSP).toContain("worker-src 'self'")
    expect(CSP).toContain("manifest-src 'self'")
    expect(CSP).toContain("connect-src 'self'")
    expect(securityHeaders['Content-Security-Policy']).toBe(CSP)
  })

  it('sets window colours for light and dark and the iOS tags', () => {
    const media = pwaHead.meta.filter((tag) => tag.name === 'theme-color').map((tag) => tag.media)
    expect(media).toEqual(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'])
    expect(pwaHead.meta.some((tag) => tag.name === 'apple-mobile-web-app-capable')).toBe(true)
    expect(pwaHead.link.some((tag) => tag.rel === 'apple-touch-icon')).toBe(true)
    expect(pwaHead.link).toContainEqual({ rel: 'manifest', href: '/manifest.webmanifest' })
  })
})
