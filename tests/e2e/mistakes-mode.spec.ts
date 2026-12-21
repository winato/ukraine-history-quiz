import { expect, test } from '@playwright/test'
import {
  startAttemptViaApi,
  submitAttemptWithMistakesViaApi,
  submitSessionViaApi,
} from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

// The time limit scales with the question count: 15 s for 10 questions in e2e, so the local slowMo would
// run a mistakes attempt past its deadline
test.use({ launchOptions: { slowMo: 0 } })

const mistakesButton = (count: number) => ({ name: `Робота над помилками (${count})` })

test('a wrong answer becomes a mistake and leaves the list once answered correctly', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  await loginViaUi(page, credentials)

  // `page.request` shares the browser's cookies, so the attempts belong to the signed-in user
  const [mistakeQuestionId] = await submitAttemptWithMistakesViaApi(page.request, 1)

  await test.step('the dashboard counts one mistake', async () => {
    await gotoHydrated(page, '/quiz')
    await expect(page.getByRole('link', mistakesButton(1))).toBeVisible()
  })

  await test.step('a mistakes attempt holds exactly that question', async () => {
    const mistakesSession = await startAttemptViaApi(page.request, 'mistakes')
    expect(mistakesSession.mode).toBe('mistakes')
    expect(mistakesSession.questions.map((question) => question.id)).toEqual([mistakeQuestionId])
    await submitSessionViaApi(page.request, mistakesSession)
  })

  await test.step('after a correct answer there is nothing left to practice', async () => {
    await page.reload()
    await expect(page.getByRole('button', mistakesButton(0))).toBeDisabled()
    await expect(page.getByText("Тут з'являться питання, на які ви відповіли неправильно")).toBeVisible()
    const startResponse = await page.request.post('/api/tests/start', { data: { mode: 'mistakes' } })
    expect(startResponse.status()).toBe(422)
  })
})

test('starts a mistakes attempt from the dashboard and reports the progress', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  await loginViaUi(page, credentials)
  await submitAttemptWithMistakesViaApi(page.request, 10)
  await gotoHydrated(page, '/quiz')

  await page.getByRole('link', mistakesButton(10)).click()
  await expect(page).toHaveURL(/\/quiz\/take\?mode=mistakes$/)
  await expect(page.getByText('Помилки · Питання 1 із 10')).toBeVisible()

  // Resumes the attempt the page started; answering through the API keeps the test well inside the deadline
  const mistakesSession = await startAttemptViaApi(page.request)
  expect(mistakesSession.mode).toBe('mistakes')
  const { attemptId } = await submitSessionViaApi(page.request, mistakesSession, 4)

  await gotoHydrated(page, `/quiz/results/${attemptId}`)
  await expect(page.getByText('6 із 10 правильно')).toBeVisible()
  await expect(page.getByText('Виправлено 6, залишилось 4')).toBeVisible()
  await expect(page.locator('.attempt-mode-badge')).toHaveText('Помилки')
  await expect(page.getByRole('link', { name: 'Ще раз помилки' })).toHaveAttribute('href', '/quiz/take?mode=mistakes')

  await gotoHydrated(page, '/quiz')
  await expect(page.getByRole('link', mistakesButton(4))).toBeVisible()
  await expect(page.locator('.attempt-history-list__item .attempt-mode-badge')).toHaveCount(1)
})

test('asks what to do with an unfinished attempt of the other kind', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  await loginViaUi(page, credentials)
  await submitAttemptWithMistakesViaApi(page.request, 2)
  const activeRandomSession = await startAttemptViaApi(page.request)
  await gotoHydrated(page, '/quiz')

  await test.step('continuing resumes the unfinished random attempt', async () => {
    await page.getByRole('link', mistakesButton(2)).click()
    await expect(page.getByRole('heading', { name: 'У вас є незавершений тест' })).toBeVisible()
    await page.getByRole('button', { name: 'Продовжити незавершений' }).click()
    await expect(page.getByText(/^Питання 1 із 10$/)).toBeVisible()
    await expect(page).toHaveURL(/\/quiz\/take$/)
  })

  await test.step('finishing grades it and starts the mistakes attempt', async () => {
    await gotoHydrated(page, '/quiz/take?mode=mistakes')
    await page.getByRole('button', { name: 'Завершити й почати новий' }).click()
    await expect(page.getByText(/^Помилки · Питання 1 із/)).toBeVisible()
    const finishedResponse = await page.request.get(`/api/tests/${activeRandomSession.id}`)
    expect(finishedResponse.ok()).toBe(true)
  })
})
