import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

export const QUESTIONS_PER_TEST = 10

const QUESTION_NUMBERS = Array.from({ length: QUESTIONS_PER_TEST }, (_unused, questionIndex) => questionIndex + 1)

/** Fixture questions always have the correct answer in the first option, labelled "А". */
export const correctOptionButton = (page: Page): Locator =>
  page.getByRole('button', { name: /^А\s*Правильна відповідь/ })

/** Waits until /quiz/take shows this question of a full-length attempt. */
export const expectQuestion = async (page: Page, questionNumber: number): Promise<void> => {
  await expect(page.getByText(`Питання ${questionNumber} із ${QUESTIONS_PER_TEST}`)).toBeVisible()
}

const answerQuestion = async (page: Page, questionNumber: number): Promise<void> => {
  const advanceButton = page.getByRole('button', {
    name: questionNumber === QUESTIONS_PER_TEST ? 'Завершити тест' : 'Далі',
  })

  await expectQuestion(page, questionNumber)
  await expect(advanceButton).toBeDisabled()
  await correctOptionButton(page).click()
  await expect(advanceButton).toBeEnabled()
  await advanceButton.click()
}

/** On /quiz/take: answers every question correctly, one after another, and submits. */
export const answerAllQuestions = async (page: Page): Promise<void> => {
  await QUESTION_NUMBERS.reduce<Promise<void>>(async (previousAnswer, questionNumber) => {
    await previousAnswer
    await answerQuestion(page, questionNumber)
  }, Promise.resolve())
}
