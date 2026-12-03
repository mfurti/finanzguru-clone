import { expect, test } from '@playwright/test'

/**
 * 016 US2: the device keeps only the app shell; without connection the static offline page
 * appears instead of any figures. Runs against the production build with the service worker.
 */
test.describe('no stale figures (016 US2)', () => {
  test.use({ serviceWorkers: 'allow' })

  test('the offline page is served at the address the service worker precaches', async ({
    request,
  }) => {
    const response = await request.get('/offline.html')
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/html')
    expect(await response.text()).toContain('Keine Verbindung zum Server')
  })

  test('the device keeps no server answers and no app pages (Q3)', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(async () => navigator.serviceWorker.ready)
    // Use the app a little so any runtime caching would have happened.
    await page.goto('/transactions')
    await page.waitForLoadState('networkidle')
    const cached = await page.evaluate(async () => {
      const urls: string[] = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) urls.push(new URL(request.url).pathname)
      }
      return urls
    })
    expect(cached.length).toBeGreaterThan(0)
    expect(cached.filter((path) => path.startsWith('/api'))).toEqual([])
    const pages = cached.filter(
      (path) => !/\.(?:js|css|woff2|png|ico|svg|webmanifest|json)$/.test(path),
    )
    expect(pages).toEqual(['/offline.html'])
  })

  test('without connection a page shows the offline page, no amounts (Q4)', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await page.evaluate(async () => navigator.serviceWorker.ready)
    await page.reload()
    await context.setOffline(true)
    await page.goto('/transactions').catch(() => undefined)
    await expect(page.getByTestId('offline-page')).toBeVisible()
    await expect(page.getByTestId('offline-page')).toContainText('Keine Verbindung zum Server')
    await expect(page.locator('body')).not.toContainText('€')
    await context.setOffline(false)
  })

  test('a new app version waits for "Neu laden" instead of taking over (Q5)', async ({
    request,
  }) => {
    // A real version change needs two builds; the server answers the browser's own update
    // request with the build-time ETag, so it cannot be faked here. The "Neu laden" notice is
    // covered by the component test (app-update-notice.spec.ts) and quickstart Q5. Here: the
    // service worker does not activate itself, it waits for the app's SKIP_WAITING message.
    const sw = await (await request.get('/sw.js')).text()
    expect(sw).toContain('SKIP_WAITING')
    expect(sw).not.toMatch(/\bclientsClaim\(|self\.skipWaiting\(\)\s*[,;]/)
  })
})
