import { expect, test } from '@playwright/test'

/**
 * 016 US1: the app is installable (manifest, service worker, iOS tags, colours per scheme).
 * Runs against the production build the E2E web server starts. Installing on real phones is
 * the owner's check (quickstart Q1–Q2).
 */
test.describe('installable app (016 US1)', () => {
  test.use({ serviceWorkers: 'allow' })

  test('serves a manifest with name, start address, standalone display and icons', async ({
    request,
  }) => {
    const response = await request.get('/manifest.webmanifest')
    expect(response.ok()).toBe(true)
    expect(response.headers()['cache-control']).toContain('max-age=0')
    const manifest = await response.json()
    expect(manifest).toMatchObject({
      name: 'Vermögenskompass',
      short_name: 'Kompass',
      lang: 'de',
      start_url: '/',
      scope: '/',
      display: 'standalone',
    })
    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes)
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
    for (const icon of manifest.icons as { src: string }[]) {
      expect((await request.get(`/${icon.src}`)).ok(), icon.src).toBe(true)
    }
  })

  test('registers the service worker for the whole app and links the manifest', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      /manifest\.webmanifest/,
    )
    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      return registration.scope
    })
    expect(new URL(scope).pathname).toBe('/')
  })

  test('has window colours for light and dark and the iOS home screen tags', async ({ page }) => {
    await page.goto('/')
    const media = await page
      .locator('meta[name="theme-color"]')
      .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('media')))
    expect(media).toEqual(
      expect.arrayContaining(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)']),
    )
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
      'content',
      'yes',
    )
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
  })
})
