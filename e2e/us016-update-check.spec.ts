import { expect, test } from '@playwright/test'

/**
 * 016 US3: update check with the release source faked by the E2E API (running 0.16.0, newest
 * 0.16.1). Ends switched off, so no later test sees the hint.
 */
test.describe('update check (016 US3)', () => {
  test('shows the newer version, hints once, and can be switched off (Q6, Q9)', async ({
    page,
  }) => {
    // Desktop and mobile share one database: start each run switched on, nothing dismissed.
    const reset = await page.request.patch('/api/settings', {
      data: { updateCheck: true, updateHintDismissed: null },
    })
    expect(reset.ok()).toBe(true)
    await page.goto('/settings/about')
    const card = page.getByTestId('update-card')
    await expect(card.getByTestId('update-running')).toHaveText('0.16.0')

    await card.getByTestId('update-check-now').click()
    await expect(card.getByTestId('update-status')).toHaveText('Update verfügbar')
    await expect(card.getByTestId('update-latest')).toContainText('0.16.1')
    await expect(card.getByTestId('update-release-link')).toHaveAttribute('target', '_blank')

    // The hint shows on the other pages until dismissed for this version.
    await page.goto('/')
    const hint = page.getByTestId('update-hint')
    await expect(hint).toContainText('0.16.1')
    await hint.getByRole('button', { name: 'Hinweis ausblenden' }).click()
    await expect(hint).toBeHidden()
    await page.reload()
    await expect(page.getByTestId('main-tabs')).toBeVisible()
    await expect(page.getByTestId('update-hint')).toBeHidden()

    // Switched off: no check, clear state.
    await page.goto('/settings/about')
    await page.getByTestId('update-toggle').click()
    await expect(card.getByTestId('update-status')).toHaveText('Update-Prüfung ausgeschaltet')
    await expect(card.getByTestId('update-check-now')).toBeHidden()
  })
})
