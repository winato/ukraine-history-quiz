import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { createTestCredentials, gotoHydrated } from './helpers/auth'
import { createGuestSessionViaApi, GUEST_BANNER_TITLE, test } from './helpers/guest'
import { submitAttemptViaApi } from './helpers/attempts'

// Attempts last 15 s in e2e: answering all 10 questions at the local slowMo would run past the deadline
test.use({ launchOptions: { slowMo: 0 } })

const QUESTIONS_PER_TEST = 10
const QUESTION_NUMBERS = Array.from({ length: QUESTIONS_PER_TEST }, (_unused, questionIndex) => questionIndex + 1)
const UNKNOWN_ATTEMPT_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa'

const correctOptionButton = (page: Page): Locator => page.getByRole('button', { name: /^А\s*Правильна відповідь/ })

const answerQuestion = async (page: Page, questionNumber: number): Promise<void> => {
  const advanceButton = page.getByRole('button', {
    name: questionNumber === QUESTIONS_PER_TEST ? 'Завершити тест' : 'Далі',
  })
  await expect(page.getByText(`Питання ${questionNumber} із ${QUESTIONS_PER_TEST}`)).toBeVisible()
  await correctOptionButton(page).click()
  await expect(advanceButton).toBeEnabled()
  await advanceButton.click()
}

test('guest takes a quiz, registers from the result banner and finds it in the history', async ({ page }) => {
  const credentials = createTestCredentials()

  await test.step('start from the landing page without registering', async () => {
    await gotoHydrated(page, '/')
    await page.getByRole('link', { name: 'Спробувати без реєстрації' }).click()
    await expect(page).toHaveURL('/quiz/take')
  })

  await test.step('answer all questions', async () => {
    await QUESTION_NUMBERS.reduce<Promise<void>>(async (previousAnswer, questionNumber) => {
      await previousAnswer
      await answerQuestion(page, questionNumber)
    }, Promise.resolve())
  })

  const attemptId = await test.step('see the result with the registration banner', async () => {
    await expect(page).toHaveURL(/\/quiz\/results\/[a-f0-9]{24}$/)
    await expect(page.getByText(`${QUESTIONS_PER_TEST} із ${QUESTIONS_PER_TEST} правильно`)).toBeVisible()
    await expect(page.getByRole('heading', { name: GUEST_BANNER_TITLE })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Всі тести' })).toHaveCount(0)
    return page.url().split('/').pop() as string
  })

  await test.step('register through the banner link', async () => {
    await page.getByRole('link', { name: 'Зареєструватись' }).click()
    await expect(page).toHaveURL(/\/register\?callbackUrl=/)
    await page.waitForLoadState('networkidle')
    await page.getByLabel('Email').fill(credentials.email)
    await page.getByLabel('Пароль', { exact: true }).fill(credentials.password)
    await page.getByLabel('Підтвердіть пароль').fill(credentials.password)
    await page.getByRole('button', { name: 'Зареєструватись' }).click()
    await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  })

  await test.step('log in and land back on the result', async () => {
    await page.waitForLoadState('networkidle')
    await page.getByLabel('Email').fill(credentials.email)
    await page.getByLabel('Пароль').fill(credentials.password)
    await page.getByRole('button', { name: 'Увійти' }).click()
    await expect(page).toHaveURL(`/quiz/results/${attemptId}`)
    await expect(page.getByText(`${QUESTIONS_PER_TEST} із ${QUESTIONS_PER_TEST} правильно`)).toBeVisible()
    await expect(page.getByRole('heading', { name: GUEST_BANNER_TITLE })).toHaveCount(0)
  })

  await test.step('the guest attempt is now in the account history', async () => {
    await gotoHydrated(page, '/quiz')
    await expect(page.getByText(`${QUESTIONS_PER_TEST} / ${QUESTIONS_PER_TEST} правильно`)).toHaveCount(1)
  })
})

test('a guest who already completed a test is asked to register instead of seeing an error', async ({ page }) => {
  await createGuestSessionViaApi(page.request)
  await submitAttemptViaApi(page.request)

  await gotoHydrated(page, '/quiz/take')

  await expect(page.getByRole('heading', { name: 'Ви вже пройшли пробний тест' })).toBeVisible()
  await expect(page.getByText(/^Питання \d+ із/)).toHaveCount(0)
  await expect(page.getByText('Пробний тест', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Зареєструватись' })).toHaveAttribute(
    'href',
    /\/register\?callbackUrl=/,
  )
  await expect(page.getByRole('link', { name: 'Увійти' }).last()).toBeVisible()
})

test('an unavailable result shows the expired state with a registration CTA', async ({ page }) => {
  await createGuestSessionViaApi(page.request)

  await gotoHydrated(page, `/quiz/results/${UNKNOWN_ATTEMPT_ID}`)

  await expect(page.getByRole('heading', { name: 'Результат більше недоступний' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Зареєструватись' })).toBeVisible()
})

test('the guest banner links carry the result as callbackUrl', async ({ page }) => {
  await createGuestSessionViaApi(page.request)
  const attemptId = await submitAttemptViaApi(page.request)

  await gotoHydrated(page, `/quiz/results/${attemptId}`)

  const expectedCallback = `callbackUrl=${encodeURIComponent(`/quiz/results/${attemptId}`)}`
  await expect(page.getByRole('link', { name: 'Зареєструватись' })).toHaveAttribute('href', new RegExp(expectedCallback))
  await expect(page.getByRole('link', { name: 'Увійти' }).last()).toHaveAttribute('href', new RegExp(expectedCallback))
})

test('on /dashboard a guest can start only the quick quiz; exam and mistakes ask to register', async ({ page }) => {
  await gotoHydrated(page, '/dashboard')

  await expect(page.getByRole('link', { name: 'Повний тест НМТ' })).toHaveAttribute(
    'href',
    `/register?callbackUrl=${encodeURIComponent('/exam')}`,
  )
  await expect(page.getByRole('link', { name: 'Робота над помилками' })).toHaveAttribute(
    'href',
    `/register?callbackUrl=${encodeURIComponent('/quiz/take?mode=mistakes')}`,
  )

  await page.getByRole('link', { name: 'Швидкий квіз' }).click()
  await expect(page).toHaveURL('/quiz/take')
  await expect(page.getByText(/^Питання 1 із/)).toBeVisible()
})
