import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import type { TestAttemptSession } from '../../shared/contract/tests'
import { startAttemptViaApi } from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { E2E_QUIZ_DURATION_SECONDS } from './e2e.config'

interface SubmittedAnswer {
  readonly questionId: string
  readonly selectedOptionIndex: number | null
}

interface SubmittedPayload {
  readonly answers: ReadonlyArray<SubmittedAnswer>
}

const QUESTIONS_PER_TEST = 10
const ANSWERED_IN_TIME = 3
const SUBMIT_GRACE_MILLISECONDS = 5_000
// Margin over the grace period, so the late requests are clearly past it
const DEADLINE_MARGIN_MILLISECONDS = 1_000
// Room for the auto-submit request and the results page after the timer hits 0:00
const AUTO_SUBMIT_TIMEOUT_MILLISECONDS = 10_000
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

const toDurationMilliseconds = (attemptSession: TestAttemptSession): number =>
  Date.parse(attemptSession.expiresAt) - Date.parse(attemptSession.startedAt)

const skipOnLongAttempts = (attemptSession: TestAttemptSession): void => {
  const durationMilliseconds = toDurationMilliseconds(attemptSession)
  test.skip(
    durationMilliseconds > E2E_QUIZ_DURATION_SECONDS * 1000,
    `The reused dev server has ${durationMilliseconds / 1000} s attempts: start it with NUXT_QUIZ_DURATION_SECONDS=${E2E_QUIZ_DURATION_SECONDS} or stop it`,
  )
}

test('at 0:00 the quiz locks, submits the answers given so far and opens the results', async ({ page, request }) => {
  test.setTimeout(60_000)
  await loginViaUi(page, await registerViaApi(request))
  await gotoHydrated(page, '/quiz')

  const startResponsePromise = page.waitForResponse((response) => response.url().endsWith('/api/tests/start'))
  await page.getByRole('link', { name: 'Почати квіз' }).click()
  const attemptSession = (await (await startResponsePromise).json()) as TestAttemptSession
  skipOnLongAttempts(attemptSession)

  const timer = page.getByRole('timer', { name: 'Залишилось часу' })

  await test.step('the timer counts down in mm:ss once the questions load', async () => {
    await expect(timer).toHaveText(/^00:(0\d|1[0-5])$/)
  })

  await test.step(`answer ${ANSWERED_IN_TIME} questions and leave the rest`, async () => {
    const saveStatuses = await answerQuestions(page, questionNumbersBetween(1, ANSWERED_IN_TIME))
    expect(saveStatuses).toEqual([204, 204, 204])
  })

  await test.step('time runs out: the answers are submitted without a click', async () => {
    const submitRequestPromise = page.waitForRequest(
      (submitRequest) => submitRequest.url().endsWith(`/api/tests/${attemptSession.id}/submit`),
      { timeout: toDurationMilliseconds(attemptSession) + AUTO_SUBMIT_TIMEOUT_MILLISECONDS },
    )
    const submitRequest = await submitRequestPromise
    const submittedAnswers = (submitRequest.postDataJSON() as SubmittedPayload).answers
    expect(submittedAnswers.filter((answer) => answer.selectedOptionIndex === null)).toHaveLength(
      QUESTIONS_PER_TEST - ANSWERED_IN_TIME,
    )
  })

  await test.step('the results show the timeout and the unanswered questions', async () => {
    await expect(page).toHaveURL(/\/quiz\/results\/[a-f0-9]{24}$/, { timeout: AUTO_SUBMIT_TIMEOUT_MILLISECONDS })
    await expect(page.getByText('30%')).toBeVisible()
    await expect(page.getByText(`${ANSWERED_IN_TIME} із ${QUESTIONS_PER_TEST} правильно`)).toBeVisible()
    await expect(page.getByText(/Час вийшов/)).toBeVisible()
    await expect(page.getByText('Без відповіді', { exact: true })).toHaveCount(QUESTIONS_PER_TEST - ANSWERED_IN_TIME)
  })

  await test.step('the history marks the attempt as timed out, without a duration', async () => {
    await page.goto('/quiz')
    await expect(page.getByText(`${ANSWERED_IN_TIME} / ${QUESTIONS_PER_TEST} правильно`)).toBeVisible()
    await expect(page.getByText('Час вийшов', { exact: true })).toBeVisible()
    await expect(page.getByText(/^за \d+:\d{2}$/)).toHaveCount(0)
  })
})

test('after the deadline plus grace, saves are refused and a submit grades only the saved answers', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000)
  await loginViaUi(page, await registerViaApi(request))
  const attemptSession = await startAttemptViaApi(page.request)
  // Taken after the response, so the wait below errs on the late side of the deadline
  const receivedAt = Date.now()
  skipOnLongAttempts(attemptSession)

  const answersUrl = `/api/tests/${attemptSession.id}/answers`
  const allCorrectAnswers = attemptSession.questions.map((question) => ({ questionId: question.id, selectedOptionIndex: 0 }))
  const [inTimeAnswers, lateAnswers] = [
    allCorrectAnswers.slice(0, ANSWERED_IN_TIME),
    allCorrectAnswers.slice(ANSWERED_IN_TIME),
  ]

  const saveAnswers = async (answers: ReadonlyArray<SubmittedAnswer>): Promise<Array<number>> =>
    Promise.all(answers.map(async (answer) => (await page.request.put(answersUrl, { data: answer })).status()))

  await test.step(`save ${ANSWERED_IN_TIME} answers in time`, async () => {
    expect(await saveAnswers(inTimeAnswers)).toEqual([204, 204, 204])
  })

  await test.step('wait past the deadline plus grace', async () => {
    // Counted from the server's clock, like the client timer: expiresAt - serverNow from receipt
    const remainingMilliseconds = Date.parse(attemptSession.expiresAt) - Date.parse(attemptSession.serverNow)
    const lateAt = receivedAt + remainingMilliseconds + SUBMIT_GRACE_MILLISECONDS + DEADLINE_MARGIN_MILLISECONDS
    await page.waitForTimeout(Math.max(0, lateAt - Date.now()))
  })

  await test.step('late saves are refused, and a late submit gets the timed-out result', async () => {
    expect(new Set(await saveAnswers(lateAnswers))).toEqual(new Set([409]))
    const submitResponse = await page.request.post(`/api/tests/${attemptSession.id}/submit`, {
      data: { answers: allCorrectAnswers },
    })
    expect(submitResponse.status()).toBe(200)
    expect(await submitResponse.json()).toMatchObject({
      score: ANSWERED_IN_TIME,
      totalQuestions: QUESTIONS_PER_TEST,
      finishReason: 'timeout',
    })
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
    expect(((await resumedResponse.json()) as TestAttemptSession).id).toBe(attemptSession.id)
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
