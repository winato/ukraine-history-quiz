import type { QuestionDifficulty, QuestionOption } from '../../../server/models/Question'

interface FixtureQuestion {
  readonly text: string
  readonly options: Array<QuestionOption>
  readonly category: string
  readonly difficulty: QuestionDifficulty
}

const DIFFICULTIES: ReadonlyArray<QuestionDifficulty> = ['easy', 'medium', 'hard']

// More than the 10 questions the API serves, so the random selection is still exercised
const FIXTURE_QUESTION_COUNT = 12

/**
 * Synthetic questions where the first option (А) is always correct,
 * so a test that always picks А can assert a 100% score.
 */
export const FIXTURE_QUESTIONS: ReadonlyArray<FixtureQuestion> = Array.from(
  { length: FIXTURE_QUESTION_COUNT },
  (_unused, questionIndex): FixtureQuestion => {
    const questionNumber = questionIndex + 1
    return {
      text: `E2E питання №${questionNumber}: яка відповідь правильна?`,
      options: [
        { text: `Правильна відповідь ${questionNumber}`, isCorrect: true },
        { text: `Хибна відповідь ${questionNumber}-1`, isCorrect: false },
        { text: `Хибна відповідь ${questionNumber}-2`, isCorrect: false },
        { text: `Хибна відповідь ${questionNumber}-3`, isCorrect: false },
      ],
      category: 'E2E',
      difficulty: DIFFICULTIES[questionIndex % DIFFICULTIES.length] ?? 'easy',
    }
  },
)
