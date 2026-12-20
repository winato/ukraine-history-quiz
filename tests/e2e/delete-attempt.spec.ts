import { test, expect } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'
import { loginViaUi, registerViaApi } from './helpers/auth'

interface QuizQuestion {
  readonly id: string
}

// Shares the browser context's cookies, so the attempt is saved for the logged-in user
const submitAttemptViaApi = async (request: APIRequestContext): Promise<string> => {
  const questionsResponse = await request.get('/api/questions')
  const questions = (await questionsResponse.json()) as Array<QuizQuestion>
  const submitResponse = await request.post('/api/tests', {
    data: {
      answers: questions.map((question) => ({ questionId: question.id, selectedOptionIndex: 0 })),
    },
  })
  expect(submitResponse.ok()).toBe(true)
  const { id: attemptId } = (await submitResponse.json()) as { id: string }
  return attemptId
}

const openDeleteDialog = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: /^Видалити результат від/ }).click()
  await expect(page.getByRole('alertdialog')).toContainText('буде видалено назавжди')
}

test('deletes an old result only after confirmation', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  await loginViaUi(page, credentials)
  const attemptId = await submitAttemptViaApi(page.request)
  await page.reload()

  const attemptRow = page.locator('.dashboard__attempt-item')
  await expect(attemptRow).toHaveCount(1)

  await test.step('cancel keeps the result', async () => {
    await openDeleteDialog(page)
    await page.getByRole('button', { name: 'Скасувати' }).click()
    await expect(page.getByRole('alertdialog')).toBeHidden()
    await expect(attemptRow).toHaveCount(1)
  })

  await test.step('confirm removes the result', async () => {
    await openDeleteDialog(page)
    await page.getByRole('button', { name: 'Видалити назавжди' }).click()
    await expect(page.getByRole('alertdialog')).toBeHidden()
    await expect(page.getByText('Ще немає тестів')).toBeVisible()
  })

  await test.step('the result is gone on the server', async () => {
    await page.reload()
    await expect(page.getByText('Ще немає тестів')).toBeVisible()
    const resultResponse = await page.request.get(`/api/tests/${attemptId}`)
    expect(resultResponse.status()).toBe(404)
  })
})

test('cannot delete another user\'s result', async ({ browser, request }) => {
  const ownerContext = await browser.newContext()
  const ownerPage = await ownerContext.newPage()
  await loginViaUi(ownerPage, await registerViaApi(request))
  const attemptId = await submitAttemptViaApi(ownerPage.request)

  const intruderContext = await browser.newContext()
  const intruderPage = await intruderContext.newPage()
  await loginViaUi(intruderPage, await registerViaApi(request))

  const deleteResponse = await intruderPage.request.delete(`/api/tests/${attemptId}`)
  expect(deleteResponse.status()).toBe(404)

  const ownerResultResponse = await ownerPage.request.get(`/api/tests/${attemptId}`)
  expect(ownerResultResponse.ok()).toBe(true)

  await ownerContext.close()
  await intruderContext.close()
})
