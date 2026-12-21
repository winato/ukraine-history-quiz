import { test, expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import { submitAttemptViaApi } from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

const HISTORY_PAGE_SIZE = 10
const SUBMITTED_ATTEMPT_COUNT = 12

// One after another: a user has at most one active attempt, so parallel starts would resume the same one
const submitAttemptsInSequence = async (request: APIRequestContext, attemptCount: number): Promise<void> => {
  await Array.from({ length: attemptCount }).reduce<Promise<unknown>>(
    async (previousSubmit) => {
      await previousSubmit
      return submitAttemptViaApi(request)
    },
    Promise.resolve(),
  )
}

test('loads 10 results first and the rest on scroll', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  await loginViaUi(page, credentials)
  await submitAttemptsInSequence(page.request, SUBMITTED_ATTEMPT_COUNT)

  // Short viewport, so the first page fills it and the sentinel starts out of view
  await page.setViewportSize({ width: 1280, height: 500 })
  await gotoHydrated(page, '/quiz')

  const attemptRows = page.locator('.attempt-history-list__item')
  await expect(attemptRows).toHaveCount(HISTORY_PAGE_SIZE)

  await attemptRows.last().scrollIntoViewIfNeeded()
  await expect(attemptRows).toHaveCount(SUBMITTED_ATTEMPT_COUNT)
  await expect(page.locator('.history-load-more__sentinel')).toHaveCount(0)
})
