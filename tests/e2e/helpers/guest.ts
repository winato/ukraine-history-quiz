import { test as base, expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

export const GUEST_BANNER_TITLE = 'Зареєструйтесь, щоб зберегти результат і бачити прогрес'

const randomOctet = (): number => 1 + Math.floor(Math.random() * 254)

const uniqueClientIp = (): string => `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`

/**
 * Guest session creation is limited to 10/hour per IP and the server trusts X-Forwarded-For. Every test
 * gets its own fake client IP (page, page.request and context share it), so specs never exhaust one bucket.
 */
export const test = base.extend({
  // Playwright requires an object-destructuring first argument, even when no fixture is used
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'X-Forwarded-For': uniqueClientIp() })
  },
})

/** Creates the guest cookie on the request's context (shared with `page.request`). */
export const createGuestSessionViaApi = async (request: APIRequestContext): Promise<void> => {
  const sessionResponse = await request.post('/api/guest/session')
  expect(sessionResponse.ok()).toBe(true)
}
