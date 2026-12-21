import type { QuizStartState } from '~/composables/useQuizStart'
import type { AttemptMode } from '~/api/generated/model'

export interface GuestPrompt {
  readonly title: string
  readonly text: string
}

const GUEST_LIMIT_PROMPT: GuestPrompt = {
  title: 'Ви вже пройшли пробний тест',
  text: 'Без реєстрації тест можна пройти лише один раз. Зареєструйтесь або увійдіть, щоб проходити тести далі й бачити свій прогрес.',
}
const TOO_MANY_REQUESTS_TEXT = 'Спробуйте пізніше або зареєструйтесь.'

const HEADER_LABELS: Readonly<Record<Exclude<QuizStartState['kind'], 'ready'>, string>> = {
  // While loading, a question number would flash even for a guest who is about to get the "already tried" prompt
  loading: 'Завантаження…',
  guestLimit: 'Пробний тест',
  tooManyRequests: 'Пробний тест',
  noMistakes: 'Робота над помилками',
  conflict: 'Незавершений тест',
  error: 'Тест недоступний',
}

/** Limit reached or too many guest sessions: the visitor is invited to register instead of seeing a load error. */
export const toGuestPrompt = (startState: QuizStartState): GuestPrompt | null => {
  // Own copy instead of the server's generic message: the visitor should learn why they can't start again
  if (startState.kind === 'guestLimit') return GUEST_LIMIT_PROMPT
  if (startState.kind === 'tooManyRequests') {
    return { title: 'Забагато спроб', text: startState.message ?? TOO_MANY_REQUESTS_TEXT }
  }
  return null
}

/** `Питання 3 із 10`; without an attempt there is no question to count, so the state is named instead. */
export const toHeaderLabel = (startState: QuizStartState, currentQuestionIndex: number): string => {
  if (startState.kind !== 'ready') return HEADER_LABELS[startState.kind]
  const progressLabel = `Питання ${currentQuestionIndex + 1} із ${startState.session.questions.length}`
  // The session's mode, not the requested one: a resumed attempt keeps the mode it was started in
  return startState.session.mode === 'mistakes' ? `Помилки · ${progressLabel}` : progressLabel
}

/** Names the unfinished attempt that blocks the requested one: a conflict means it is in the other mode. */
export const toActiveAttemptTitle = (requestedMode: AttemptMode): string =>
  requestedMode === 'mistakes' ? 'У вас є незавершений тест' : 'У вас є незавершена робота над помилками'
