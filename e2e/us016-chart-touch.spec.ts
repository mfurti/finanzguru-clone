import { expect, test, type CDPSession, type Page } from '@playwright/test'

/**
 * 016 US4: on a touch screen a sideways finger drag across a chart moves its readout like the
 * mouse and selects no text; a vertical swipe still scrolls. Real touch input via CDP.
 */
async function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  x: number,
  y: number,
): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
  })
}

async function crosshairX(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      document
        .querySelector<SVGLineElement>('[data-testid="networth-card"] [class*="crosshair"] line')
        ?.getAttribute('x1') ?? null,
  )
}

test.describe('charts by finger (016 US4)', () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== 'mobile', 'touch runs on mobile')
  })

  test('a sideways drag moves the readout and selects no text (Q10)', async ({ page }) => {
    await page.goto('/')
    const chart = page.getByTestId('networth-card').locator('svg').first()
    await expect(chart).toBeVisible()
    await chart.scrollIntoViewIfNeeded()
    const box = (await chart.boundingBox())!
    const y = box.y + box.height / 2
    const cdp = await page.context().newCDPSession(page)

    await touch(cdp, 'touchStart', box.x + box.width * 0.2, y)
    const positions: (string | null)[] = []
    for (const share of [0.3, 0.5, 0.7]) {
      await touch(cdp, 'touchMove', box.x + box.width * share, y)
      await page.waitForTimeout(100)
      positions.push(await crosshairX(page))
    }
    expect(positions.every((value) => value !== null)).toBe(true)
    expect(new Set(positions).size).toBe(3)
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('')
    await touch(cdp, 'touchEnd', 0, 0)
  })

  test('a vertical swipe over a chart still scrolls the page', async ({ page }) => {
    await page.goto('/')
    const chart = page.getByTestId('networth-card').locator('svg').first()
    await expect(chart).toBeVisible()
    const box = (await chart.boundingBox())!
    const x = box.x + box.width / 2
    const before = await page.evaluate(() => window.scrollY)
    const cdp = await page.context().newCDPSession(page)
    await touch(cdp, 'touchStart', x, box.y + box.height - 10)
    for (let step = 1; step <= 8; step++) {
      await touch(cdp, 'touchMove', x, box.y + box.height - 10 - step * 20)
    }
    await touch(cdp, 'touchEnd', 0, 0)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
  })
})
