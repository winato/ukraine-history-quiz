import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { loginViaUi, registerViaApi } from './helpers/auth'

// Every attempt lasts NUXT_QUIZ_DURATION_SECONDS (15 s in e2e, see playwright.config.ts): answering all
// 10 questions at the local slowMo would run past the deadline
test.use({ launchOptions: { slowMo: 0 } })

const QUESTIONS_PER_TEST = 10

// Fixture questions always have the correct answer in "А" and wrong ones in "Б", "В", "Г"
const optionButton = (page: Page, letter: 'А' | 'Б'): Locator =>
  page.getByRole('button', { name: new RegExp(`^${letter}\\s*(Правильна|Хибна) відповідь`) })

const trackSegment = (page: Page, questionNumber: number): Locator =>
  page
    .getByRole('navigation', { name: 'Навігація по питаннях' })
    .getByRole('button', { name: new RegExp(`^Питання ${questionNumber},`) })

const expectQuestion = async (page: Page, questionNumber: number): Promise<void> => {
  await expect(page.getByText(`Питання ${questionNumber} із ${QUESTIONS_PER_TEST}`)).toBeVisible()
}

const answerAndAdvance = async (page: Page, questionNumber: number): Promise<void> => {
  await expectQuestion(page, questionNumber)
  await optionButton(page, 'А').click()
  await page.getByRole('button', { name: 'Далі' }).click()
}

const answerSequentially = async (page: Page, questionNumbers: ReadonlyArray<number>): Promise<void> => {
  await questionNumbers.reduce<Promise<void>>(async (previousAnswer, questionNumber) => {
    await previousAnswer
    await answerAndAdvance(page, questionNumber)
  }, Promise.resolve())
}

test('navigates via the progress track, changes an answer and submits', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  const submitButton = page.getByRole('button', { name: 'Завершити тест' })

  await test.step('start a new test', async () => {
    await loginViaUi(page, credentials)
    await page.getByRole('link', { name: 'Швидкий квіз' }).click()
    // The dashboard card's link also contains "Почати квіз": clicking before /quiz opens would hit the card again
    await expect(page).toHaveURL('/quiz')
    await page.getByRole('link', { name: 'Почати квіз' }).click()
    await expect(page).toHaveURL('/quiz/take')
  })

  await test.step('answer question 1 wrong and questions 2–5 right', async () => {
    await expectQuestion(page, 1)
    await optionButton(page, 'Б').click()
    await page.getByRole('button', { name: 'Далі' }).click()
    await answerSequentially(page, [2, 3, 4])
    await expectQuestion(page, 5)
    await optionButton(page, 'А').click()
    await expect(trackSegment(page, 5)).toHaveAccessibleName('Питання 5, відповідь надано')
  })

  await test.step('skip to the last question via the track', async () => {
    await trackSegment(page, 10).click()
    await expectQuestion(page, 10)
    await expect(trackSegment(page, 10)).toHaveAttribute('aria-current', 'step')
    await optionButton(page, 'А').click()

    await expect(submitButton).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Без відповіді: 4' })).toBeVisible()
  })

  await test.step('jump to the first gap from the hint and fill the gaps', async () => {
    await page.getByRole('button', { name: 'Без відповіді: 4' }).click()
    await answerSequentially(page, [6, 7, 8])
    await expectQuestion(page, 9)
    await optionButton(page, 'А').click()
  })

  await test.step('go back to question 1 via the track and fix the answer', async () => {
    await trackSegment(page, 1).click()
    await expectQuestion(page, 1)
    await expect(optionButton(page, 'Б')).toHaveClass(/quiz-question-card__option--selected/)
    await optionButton(page, 'А').click()
  })

  await test.step('submit from the last question', async () => {
    await trackSegment(page, 10).click()
    await expect(page.getByRole('button', { name: /^Без відповіді/ })).toHaveCount(0)
    await expect(submitButton).toBeEnabled()
    await submitButton.click()
  })

  await test.step('the result reflects the changed answer', async () => {
    await expect(page).toHaveURL(/\/quiz\/results\/[a-f0-9]{24}$/)
    await expect(page.getByText('100%')).toBeVisible()
    await expect(
      page.getByText(`${QUESTIONS_PER_TEST} із ${QUESTIONS_PER_TEST} правильно`),
    ).toBeVisible()
  })
})
