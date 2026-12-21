import { describe, expect, it } from 'vitest'
import type { QuizStartState } from '~/composables/useQuizStart'
import type { AttemptMode } from '~/api/generated/model'
import { toActiveAttemptTitle, toGuestPrompt, toHeaderLabel } from './quiz-take.utils'

const buildReadyState = (mode: AttemptMode): QuizStartState => ({
  kind: 'ready',
  session: {
    id: 'attempt-1',
    questions: ['q1', 'q2'].map((questionId) => ({
      id: questionId,
      text: 'Питання',
      options: [{ text: 'А' }, { text: 'Б' }],
      category: 'Історія',
      difficulty: 'medium',
    })),
    savedAnswers: [],
    mode,
    startedAt: '2026-03-01T10:00:00.000Z',
    expiresAt: '2026-03-01T10:10:00.000Z',
    serverNow: '2026-03-01T10:00:00.000Z',
  },
})

describe('toHeaderLabel', () => {
  it.each<[QuizStartState, string]>([
    [{ kind: 'loading' }, 'Завантаження…'],
    [{ kind: 'guestLimit' }, 'Пробний тест'],
    [{ kind: 'tooManyRequests', message: undefined }, 'Пробний тест'],
    [{ kind: 'noMistakes' }, 'Робота над помилками'],
    [{ kind: 'conflict' }, 'Незавершений тест'],
    [{ kind: 'error' }, 'Тест недоступний'],
  ])('names the state %j', (startState, expectedLabel) => {
    expect(toHeaderLabel(startState, 0)).toBe(expectedLabel)
  })

  it('counts questions of a running attempt and marks the mistakes mode', () => {
    expect(toHeaderLabel(buildReadyState('random'), 1)).toBe('Питання 2 із 2')
    expect(toHeaderLabel(buildReadyState('mistakes'), 0)).toBe('Помилки · Питання 1 із 2')
  })
})

describe('toGuestPrompt', () => {
  it('invites a guest who used their attempt to register', () => {
    expect(toGuestPrompt({ kind: 'guestLimit' })?.title).toBe('Ви вже пройшли пробний тест')
  })

  it('prefers the server text for too many requests', () => {
    expect(toGuestPrompt({ kind: 'tooManyRequests', message: 'Зачекайте' })?.text).toBe('Зачекайте')
    expect(toGuestPrompt({ kind: 'tooManyRequests', message: undefined })?.text).toBe(
      'Спробуйте пізніше або зареєструйтесь.',
    )
  })

  it('is null for every other state', () => {
    expect(toGuestPrompt({ kind: 'error' })).toBeNull()
    expect(toGuestPrompt(buildReadyState('random'))).toBeNull()
  })
})

describe('toActiveAttemptTitle', () => {
  it('names the mode other than the requested one', () => {
    expect(toActiveAttemptTitle('mistakes')).toBe('У вас є незавершений тест')
    expect(toActiveAttemptTitle('random')).toBe('У вас є незавершена робота над помилками')
  })
})
