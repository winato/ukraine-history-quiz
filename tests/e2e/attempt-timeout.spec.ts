import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { startAttemptViaApi, type AttemptSession } from './helpers/attempts'
import { loginViaUi, registerViaApi } from './helpers/auth'
import { E2E_QUIZ_DURATION_SECONDS } from './e2e.config'

const QUESTIONS_PER_TEST = 10
const ANSWERED_IN_TIME = 3
const SUBMIT_GRACE_MILLISECONDS = 5_000
// Margin over the grace period, so the late submit is clearly past it
const DEADLINE_MARGIN_MILLISECONDS = 1_000
const FOREIGN_QUESTION_ID = 'ffffffffffffffffffffffff'

// The attempt is 15 s long; the local slowMo would eat most of it
test.use({ launchOptions: { slowMo: 0 } })

// Fixture questions always have the correct answer in "А"
const correctOptionButton = (page: Page): Locator =>
  page.getByRole('button', { name: /^А\s*Правильна відповідь/ })

const isAnswerSave = (url: string, method: string): boolean => url.endsWith('/answers') && method === 'PUT'

const selectCorrectOption = async (page: Page): Promise<number> => {
  const [saveResponse] = await Promise.all([
    page.waitForResponse((response) => isAnswerSave(response.url(), response.request().method())),
    correctOptionButton(page).click(),
  ])
  return saveResponse.status()
}

const answerQuestions = async (
  page: Page,
  questionNumbers: ReadonlyArray<number>,
): Promise<Array<number>> =>
  questionNumbers.reduce<Promise<Array<number>>>(async (previousStatuses, questionNumber) => {
    const saveStatuses = await previousStatuses
    await expect(page.getByText(`Питання ${questionNumber} із ${QUESTIONS_PER_TEST}`)).toBeVisible()
    const saveStatus = await selectCorrectOption(page)
    if (questionNumber < QUESTIONS_PER_TEST) await page.getByRole('button', { name: 'Далі' }).click()
    return [...saveStatuses, saveStatus]
  }, Promise.resolve([]))

const questionNumbersBetween = (firstNumber: number, lastNumber: number): Array<number> =>
  Array.from({ length: lastNumber - firstNumber + 1 }, (_unused, offset) => firstNumber + offset)

test('a submit after the deadline counts only the answers saved in time', async ({ page, request }) => {
  test.setTimeout(60_000)
  await loginViaUi(page, await registerViaApi(request))

  const startResponsePromise = page.waitForResponse((response) => response.url().endsWith('/api/tests/start'))
  await page.getByRole('link', { name: 'Почати новий тест' }).click()
  const startResponse = await startResponsePromise
  const receivedAt = Date.now()
  const attemptSession = (await startResponse.json()) as AttemptSession
  const durationMilliseconds = Date.parse(attemptSession.expiresAt) - Date.parse(attemptSession.startedAt)

  test.skip(
    durationMilliseconds > E2E_QUIZ_DURATION_SECONDS * 1000,
    `The reused dev server has ${durationMilliseconds / 1000} s attempts: start it with NUXT_QUIZ_DURATION_SECONDS=${E2E_QUIZ_DURATION_SECONDS} or stop it`,
  )

  await test.step(`answer ${ANSWERED_IN_TIME} questions in time`, async () => {
    const saveStatuses = await answerQuestions(page, questionNumbersBetween(1, ANSWERED_IN_TIME))
    expect(saveStatuses).toEqual([204, 204, 204])
  })

  await test.step('wait past the deadline plus grace', async () => {
    // Counted from the server's clock, like the client timer: expiresAt - serverNow from receipt
    const remainingMilliseconds = Date.parse(attemptSession.expiresAt) - Date.parse(attemptSession.serverNow)
    const lateAt = receivedAt + remainingMilliseconds + SUBMIT_GRACE_MILLISECONDS + DEADLINE_MARGIN_MILLISECONDS
    await page.waitForTimeout(Math.max(0, lateAt - Date.now()))
  })

  await test.step('late answers are refused, and a submit with all of them still goes through', async () => {
    const saveStatuses = await answerQuestions(page, questionNumbersBetween(ANSWERED_IN_TIME + 1, QUESTIONS_PER_TEST))
    expect(new Set(saveStatuses)).toEqual(new Set([409]))
    await page.getByRole('button', { name: 'Завершити тест' }).click()
  })

  await test.step('the result counts only the saved answers', async () => {
    await expect(page).toHaveURL(/\/quiz\/results\/[a-f0-9]{24}$/)
    await expect(page.getByText('30%')).toBeVisible()
    await expect(page.getByText(`${ANSWERED_IN_TIME} із ${QUESTIONS_PER_TEST} правильно`)).toBeVisible()
    await expect(page.getByText(/Час вийшов/)).toBeVisible()
    await expect(page.getByText('Без відповіді', { exact: true })).toHaveCount(QUESTIONS_PER_TEST - ANSWERED_IN_TIME)
  })
})

test('the server grades exactly the questions it issued', async ({ page, request }) => {
  await loginViaUi(page, await registerViaApi(request))
  const attemptSession = await startAttemptViaApi(page.request)
  const submitUrl = `/api/tests/${attemptSession.id}/submit`
  const issuedAnswers = attemptSession.questions.map((question) => ({ questionId: question.id, selectedOptionIndex: 0 }))
  const [firstAnswer, ...otherAnswers] = issuedAnswers

  await test.step('a reload resumes the same attempt', async () => {
    const resumedResponse = await page.request.post('/api/tests/start')
    expect(resumedResponse.status()).toBe(200)
    expect(((await resumedResponse.json()) as AttemptSession).id).toBe(attemptSession.id)
  })

  await test.step('correct answers are hidden while the attempt is in progress', async () => {
    const detailResponse = await page.request.get(`/api/tests/${attemptSession.id}`)
    expect(detailResponse.status()).toBe(409)
  })

  await test.step('extra, foreign, missing or duplicate questions are rejected', async () => {
    const invalidAnswerSets = [
      [...issuedAnswers, { questionId: FOREIGN_QUESTION_ID, selectedOptionIndex: 0 }],
      [{ questionId: FOREIGN_QUESTION_ID, selectedOptionIndex: 0 }, ...otherAnswers],
      otherAnswers,
      [...otherAnswers, otherAnswers[0]],
      [firstAnswer],
    ]
    const submitStatuses = await Promise.all(
      invalidAnswerSets.map(async (answers) => (await page.request.post(submitUrl, { data: { answers } })).status()),
    )
    expect(submitStatuses).toEqual(invalidAnswerSets.map(() => 400))
  })

  await test.step('the issued set is graded, every question counted', async () => {
    const submitResponse = await page.request.post(submitUrl, { data: { answers: issuedAnswers } })
    expect(submitResponse.status()).toBe(200)
    expect(await submitResponse.json()).toMatchObject({
      score: QUESTIONS_PER_TEST,
      totalQuestions: QUESTIONS_PER_TEST,
      finishReason: 'submitted',
    })
  })
})
