import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { loginViaUi, registerViaApi } from './helpers/auth'

// Every attempt lasts NUXT_QUIZ_DURATION_SECONDS (15 s in e2e, see playwright.config.ts): answering all
// 10 questions at the local slowMo would run past the deadline
test.use({ launchOptions: { slowMo: 0 } })

const QUESTIONS_PER_TEST = 10
const QUESTION_NUMBERS = Array.from(
  { length: QUESTIONS_PER_TEST },
  (_unused, questionIndex) => questionIndex + 1,
)

// Fixture questions always have the correct answer in the first option, labelled "А"
const correctOptionButton = (page: Page): Locator =>
  page.getByRole('button', { name: /^А\s*Правильна відповідь/ })

const answerQuestion = async (page: Page, questionNumber: number): Promise<void> => {
  const isLastQuestion = questionNumber === QUESTIONS_PER_TEST
  const advanceButton = page.getByRole('button', {
    name: isLastQuestion ? 'Завершити тест' : 'Далі',
  })

  await expect(page.getByText(`Питання ${questionNumber} із ${QUESTIONS_PER_TEST}`)).toBeVisible()
  await expect(advanceButton).toBeDisabled()

  await correctOptionButton(page).click()

  await expect(advanceButton).toBeEnabled()
  await advanceButton.click()
}

test('completes a full quiz, sees results and logs out', async ({ page, request }) => {
  const credentials = await registerViaApi(request)

  await test.step('log in, pick the quick quiz card and see an empty history', async () => {
    await loginViaUi(page, credentials)
    await page.getByRole('link', { name: 'Швидкий квіз' }).click()
    await expect(page).toHaveURL('/quiz')
    await expect(page.getByText('Ще немає тестів')).toBeVisible()
  })

  await test.step('start a new test', async () => {
    await page.getByRole('link', { name: 'Почати квіз' }).click()
    await expect(page).toHaveURL('/quiz/take')
  })

  await test.step(`answer all ${QUESTIONS_PER_TEST} questions`, async () => {
    await QUESTION_NUMBERS.reduce<Promise<void>>(
      async (previousAnswer, questionNumber) => {
        await previousAnswer
        await answerQuestion(page, questionNumber)
      },
      Promise.resolve(),
    )
  })

  await test.step('see the results page', async () => {
    await expect(page).toHaveURL(/\/quiz\/results\/[a-f0-9]{24}$/)
    await expect(page.getByText('100%')).toBeVisible()
    await expect(
      page.getByText(`${QUESTIONS_PER_TEST} із ${QUESTIONS_PER_TEST} правильно`),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Розбір відповідей' })).toBeVisible()
    await expect(page.getByText('правильно', { exact: true })).toHaveCount(QUESTIONS_PER_TEST)
  })

  await test.step('see the attempt in the history', async () => {
    await page.getByRole('link', { name: 'Всі тести' }).first().click()
    await expect(page).toHaveURL('/quiz')
    await expect(
      page.getByText(`${QUESTIONS_PER_TEST} / ${QUESTIONS_PER_TEST} правильно`),
    ).toHaveCount(1)
    await expect(page.getByText(/^за \d+:\d{2}$/)).toHaveCount(1)
    await expect(page.getByText(/^Час проходження: /)).toHaveCount(1)
  })

  await test.step('go back to the mode cards and log out', async () => {
    await page.getByRole('link', { name: '← Режими' }).click()
    await expect(page).toHaveURL('/dashboard')
    await page.getByRole('button', { name: 'Вийти' }).click()
    await expect(page).toHaveURL('/login')

    await page.goto('/quiz')
    await expect(page).toHaveURL('/login')
  })
})
