import { test, expect } from '@playwright/test'
import { startAttemptViaApi, submitAttemptViaApi, submitSessionViaApi } from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

// Attempts last 15 s in e2e
test.use({ launchOptions: { slowMo: 0 }, permissions: ['clipboard-read', 'clipboard-write'] })

const SHARE_LINK_LABEL = 'Публічне посилання на результат'

test('shares a result with signed-out visitors until the link is revoked', async ({ page, browser }) => {
  const credentials = await registerViaApi(page.request)
  await loginViaUi(page, credentials)
  const { attemptId } = await submitSessionViaApi(page.request, await startAttemptViaApi(page.request), 3)
  await gotoHydrated(page, `/quiz/results/${attemptId}`)

  const shareUrl = await test.step('share: the link is shown and copied', async () => {
    await page.getByRole('button', { name: 'Поділитися' }).click()
    await expect(page.getByText('Посилання скопійовано')).toBeVisible()
    const copiedUrl = await page.evaluate(() => navigator.clipboard.readText())
    await expect(page.getByLabel(SHARE_LINK_LABEL)).toHaveValue(copiedUrl)
    return copiedUrl
  })

  await test.step('the link is still there after a reload', async () => {
    await page.reload()
    await expect(page.getByLabel(SHARE_LINK_LABEL)).toHaveValue(shareUrl)
  })

  const visitorContext = await browser.newContext()
  const visitorPage = await visitorContext.newPage()

  await test.step('a signed-out visitor sees the score and the answers, and nothing private is in the HTML', async () => {
    const publicResponse = await visitorPage.goto(shareUrl)
    expect(publicResponse?.status()).toBe(200)
    const serverHtml = (await publicResponse?.text()) ?? ''
    expect(serverHtml).toMatch(/<meta property="og:title" content="[^"]*70%/)
    expect(serverHtml).toMatch(/<meta name="robots" content="noindex"/)
    expect(serverHtml).not.toContain(credentials.email)
    expect(serverHtml).not.toContain(attemptId)
    await visitorPage.waitForLoadState('networkidle')
    await expect(visitorPage.getByRole('heading', { level: 1 })).toHaveText('70%')
    await expect(visitorPage.getByText('7 із 10 правильно')).toBeVisible()
    await expect(visitorPage.getByRole('heading', { name: 'Розбір відповідей' })).toBeVisible()
    await expect(visitorPage.locator('.attempt-review__answer--correct')).toHaveCount(7)
    await expect(visitorPage.locator('.attempt-review__option--wrong')).toHaveCount(3)
    await expect(visitorPage.getByRole('link', { name: 'Спробувати самому' })).toHaveAttribute('href', '/quiz/take')
  })

  await test.step('revoke', async () => {
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Скасувати доступ' }).click()
    await expect(page.getByText('Доступ скасовано')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Поділитися' })).toBeFocused()
  })

  await test.step('the revoked link is a 404', async () => {
    const revokedResponse = await visitorPage.goto(shareUrl)
    expect(revokedResponse?.status()).toBe(404)
    await visitorPage.waitForLoadState('networkidle')
    await expect(visitorPage.getByRole('heading', { name: 'Посилання недійсне' })).toBeVisible()
  })

  await visitorContext.close()
})

test('deleting the attempt kills its link', async ({ page }) => {
  await loginViaUi(page, await registerViaApi(page.request))
  const attemptId = await submitAttemptViaApi(page.request)
  // Concurrent requests must agree on one token
  const shareResponses = await Promise.all([1, 2, 3].map(() => page.request.post(`/api/tests/${attemptId}/share`)))
  const shareLinks = await Promise.all(
    shareResponses.map(async (shareResponse) => (await shareResponse.json()) as { readonly token: string }),
  )
  const shareTokens = new Set(shareLinks.map(({ token }) => token))
  expect(shareTokens.size).toBe(1)
  const [shareToken] = shareTokens
  expect((await page.request.get(`/api/shared-results/${shareToken}`)).status()).toBe(200)

  await page.request.delete(`/api/tests/${attemptId}`)

  expect((await page.request.get(`/api/shared-results/${shareToken}`)).status()).toBe(404)
})
