import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { test } from './helpers/guest'

const GUEST_CONTENT_SELECTOR = '.landing, .auth-page'
const GUEST_ONLY_PATHS: ReadonlyArray<string> = ['/', '/login', '/register']

/**
 * A flash lasts a few frames, too short for a visibility assertion to catch reliably,
 * so each document records whether guest-page markup was ever inserted into it.
 */
const trackGuestContent = async (page: Page): Promise<void> => {
  await page.addInitScript((guestContentSelector: string) => {
    const trackedWindow = window as Window & { hasSeenGuestContent?: boolean }
    trackedWindow.hasSeenGuestContent = false
    const guestContentObserver = new MutationObserver(() => {
      if (document.querySelector(guestContentSelector)) {
        trackedWindow.hasSeenGuestContent = true
      }
    })
    guestContentObserver.observe(document, { childList: true, subtree: true })
  }, GUEST_CONTENT_SELECTOR)
}

const hasSeenGuestContent = async (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as Window & { hasSeenGuestContent?: boolean }).hasSeenGuestContent ?? false)

test.describe('Guest-only pages for a signed-in user', () => {
  test.beforeEach(async ({ page, request }) => {
    const credentials = await registerViaApi(request)
    await loginViaUi(page, credentials)
    await trackGuestContent(page)
  })

  test('clicking the logo on /dashboard stays on /dashboard without showing the landing page', async ({
    page,
  }) => {
    await gotoHydrated(page, '/dashboard')

    await page.getByRole('link', { name: /Ukraine History Quiz/ }).click()
    await page.waitForLoadState('networkidle')

    await expect(page).toHaveURL('/dashboard')
    expect(await hasSeenGuestContent(page)).toBe(false)
  })

  GUEST_ONLY_PATHS.forEach((guestPath) => {
    test(`opening ${guestPath} goes straight to /dashboard`, async ({ page }) => {
      await gotoHydrated(page, guestPath)

      await expect(page).toHaveURL('/dashboard')
      expect(await hasSeenGuestContent(page)).toBe(false)
    })

    test(`the server redirects ${guestPath} to /dashboard before rendering`, async ({ page }) => {
      // page.request shares the browser context's session cookie
      const guestPageResponse = await page.request.get(guestPath, { maxRedirects: 0 })

      expect(guestPageResponse.status()).toBe(302)
      expect(guestPageResponse.headers().location).toBe('/dashboard')
    })
  })
})

test.describe('Signed-out visitor', () => {
  test('/quiz (history) still redirects to /login', async ({ page }) => {
    await page.goto('/quiz')

    await expect(page).toHaveURL(/\/login/)
  })

  test('/quiz/take stays open for guests', async ({ page }) => {
    await gotoHydrated(page, '/quiz/take')

    await expect(page).toHaveURL('/quiz/take')
    await expect(page.getByText(/^Питання 1 із/)).toBeVisible()
  })

  test('/quiz/results/[id] stays open for guests', async ({ page }) => {
    await gotoHydrated(page, '/quiz/results/aaaaaaaaaaaaaaaaaaaaaaaa')

    await expect(page).toHaveURL('/quiz/results/aaaaaaaaaaaaaaaaaaaaaaaa')
  })
})
