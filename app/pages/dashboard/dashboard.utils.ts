import { withCallbackUrl } from '~/utils/callback-url'
import { toMistakesHint } from '~/utils/mistakes'
import { ROUTES } from '~/utils/routes'
import type { ModeCardEntry, ModeCardsInput } from './dashboard.types'

const GUEST_CTA_LABEL = 'Зареєструватися, щоб почати'

// After registering, the guest lands in the mode they picked; their guest attempt moves to the new account
const toRegisterPath = (callbackPath: string): string => withCallbackUrl(ROUTES.register, callbackPath)

const toMistakesFacts = (mistakeCount: number | undefined): ReadonlyArray<string> =>
  mistakeCount === undefined ? ['Лише ваші помилки', '10 хв'] : [`Помилок: ${mistakeCount}`, '10 хв']

/** The three practice modes on /dashboard; guests may start only the quick quiz, the rest ask them to register. */
export const buildModeCards = (input: ModeCardsInput): ReadonlyArray<ModeCardEntry> => {
  const { isGuest, mistakeCount, hasMistakesLoadFailed } = input

  return [
    {
      mode: 'exam',
      title: 'Повний тест НМТ',
      description: 'Справжній формат НМТ: усі типи завдань і таймер, що не зупиняється. Бали за кожне завдання.',
      facts: ['30 завдань', '60 хв', '54 бали'],
      ctaLabel: isGuest ? GUEST_CTA_LABEL : 'Обрати варіант',
      to: isGuest ? toRegisterPath(ROUTES.exam) : ROUTES.exam,
      imageSrc: 'modes/exam.webp',
    },
    {
      mode: 'quiz',
      title: 'Швидкий квіз',
      description: 'Десять випадкових питань з НМТ, щоб швидко перевірити себе. Результат одразу після завершення.',
      facts: ['10 питань', '10 хв'],
      ctaLabel: 'Почати квіз',
      to: isGuest ? ROUTES.quizTake : ROUTES.quiz,
      imageSrc: 'modes/quiz.webp',
    },
    {
      mode: 'mistakes',
      title: 'Робота над помилками',
      description: 'Питання, на які ви відповіли неправильно, поки не виправите їх.',
      facts: toMistakesFacts(isGuest ? undefined : mistakeCount),
      ctaLabel: isGuest ? GUEST_CTA_LABEL : 'Виправити помилки',
      to: isGuest ? toRegisterPath(ROUTES.mistakesTake) : ROUTES.mistakesTake,
      imageSrc: 'modes/mistakes.webp',
      // No count yet (loading or failed) reads like "nothing to practise", so the card waits for one
      isDisabled: !isGuest && (mistakeCount ?? 0) === 0,
      hint: isGuest ? undefined : toMistakesHint({ mistakeCount, hasLoadFailed: hasMistakesLoadFailed }),
    },
  ]
}
