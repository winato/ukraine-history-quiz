import { withCallbackUrl } from '~/pages/login/login.utils'
import type { ModeCardEntry, ModeCardsInput } from './dashboard.types'

const EXAM_PATH = '/exam'
const QUIZ_PAGE_PATH = '/quiz'
const QUIZ_TAKE_PATH = '/quiz/take'
const MISTAKES_TAKE_PATH = '/quiz/take?mode=mistakes'
const GUEST_CTA_LABEL = 'Зареєструватися, щоб почати'

// After registering, the guest lands in the mode they picked; their guest attempt moves to the new account
const toRegisterPath = (callbackPath: string): string => withCallbackUrl('/register', callbackPath)

const toMistakesHint = ({ isGuest, mistakeCount, hasMistakesLoadFailed }: ModeCardsInput): string | undefined => {
  if (isGuest) return undefined
  if (hasMistakesLoadFailed) return 'Не вдалося завантажити помилки'
  if (mistakeCount === 0) return "Тут з'являться питання, на які ви відповіли неправильно"
  return undefined
}

const toMistakesFacts = (mistakeCount: number | undefined): ReadonlyArray<string> =>
  mistakeCount === undefined ? ['Лише ваші помилки', '10 хв'] : [`Помилок: ${mistakeCount}`, '10 хв']

/** The three practice modes on /dashboard; guests may start only the quick quiz, the rest ask them to register. */
export const buildModeCards = (input: ModeCardsInput): ReadonlyArray<ModeCardEntry> => {
  const { isGuest, mistakeCount } = input

  return [
    {
      mode: 'exam',
      title: 'Повний тест НМТ',
      description: 'Справжній формат НМТ: усі типи завдань і таймер, що не зупиняється. Бали за кожне завдання.',
      facts: ['30 завдань', '60 хв', '54 бали'],
      ctaLabel: isGuest ? GUEST_CTA_LABEL : 'Обрати варіант',
      to: isGuest ? toRegisterPath(EXAM_PATH) : EXAM_PATH,
      imageSrc: 'modes/exam.webp',
    },
    {
      mode: 'quiz',
      title: 'Швидкий квіз',
      description: 'Десять випадкових питань з НМТ, щоб швидко перевірити себе. Результат одразу після завершення.',
      facts: ['10 питань', '10 хв'],
      ctaLabel: 'Почати квіз',
      to: isGuest ? QUIZ_TAKE_PATH : QUIZ_PAGE_PATH,
      imageSrc: 'modes/quiz.webp',
    },
    {
      mode: 'mistakes',
      title: 'Робота над помилками',
      description: 'Питання, на які ви відповіли неправильно, поки не виправите їх.',
      facts: toMistakesFacts(isGuest ? undefined : mistakeCount),
      ctaLabel: isGuest ? GUEST_CTA_LABEL : 'Виправити помилки',
      to: isGuest ? toRegisterPath(MISTAKES_TAKE_PATH) : MISTAKES_TAKE_PATH,
      imageSrc: 'modes/mistakes.webp',
      // No count yet (loading or failed) reads like "nothing to practise", so the card waits for one
      isDisabled: !isGuest && (mistakeCount ?? 0) === 0,
      hint: toMistakesHint(input),
    },
  ]
}
