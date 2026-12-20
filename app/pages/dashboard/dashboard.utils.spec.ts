import { describe, expect, it } from 'vitest'
import type { ModeCardEntry, ModeCardsInput, PracticeMode } from './dashboard.types'
import { buildModeCards } from './dashboard.utils'

const USER_INPUT: ModeCardsInput = { isGuest: false, mistakeCount: 3, hasMistakesLoadFailed: false }
const GUEST_INPUT: ModeCardsInput = { isGuest: true, hasMistakesLoadFailed: false }

const findCard = (input: ModeCardsInput, mode: PracticeMode): ModeCardEntry => {
  const card = buildModeCards(input).find((modeCard) => modeCard.mode === mode)
  if (!card) throw new Error(`No ${mode} card`)
  return card
}

describe('buildModeCards', () => {
  it('builds the exam, quiz and mistakes cards in that order, each with its own image', () => {
    const cards = buildModeCards(USER_INPUT)
    expect(cards.map((card) => card.mode)).toEqual(['exam', 'quiz', 'mistakes'])
    expect(cards.map((card) => card.imageSrc)).toEqual(['modes/exam.webp', 'modes/quiz.webp', 'modes/mistakes.webp'])
  })

  describe('signed-in user', () => {
    it('sends the exam card to /exam with its key facts', () => {
      const examCard = findCard(USER_INPUT, 'exam')
      expect(examCard.to).toBe('/exam')
      expect(examCard.facts).toEqual(['30 завдань', '60 хв', '54 бали'])
    })

    it('sends the quiz card to the quiz page with its history', () => {
      expect(findCard(USER_INPUT, 'quiz').to).toBe('/quiz')
    })

    it('sends the mistakes card to a mistakes attempt and shows the count', () => {
      const mistakesCard = findCard(USER_INPUT, 'mistakes')
      expect(mistakesCard.to).toBe('/quiz/take?mode=mistakes')
      expect(mistakesCard.facts).toContain('Помилок: 3')
      expect(mistakesCard.isDisabled).toBe(false)
      expect(mistakesCard.hint).toBeUndefined()
    })

    it('disables the mistakes card with a hint when there are none', () => {
      const mistakesCard = findCard({ ...USER_INPUT, mistakeCount: 0 }, 'mistakes')
      expect(mistakesCard.isDisabled).toBe(true)
      expect(mistakesCard.facts).toContain('Помилок: 0')
      expect(mistakesCard.hint).toContain('неправильно')
    })

    it('disables the mistakes card without a count or hint while the count loads', () => {
      const mistakesCard = findCard({ ...USER_INPUT, mistakeCount: undefined }, 'mistakes')
      expect(mistakesCard.isDisabled).toBe(true)
      expect(mistakesCard.facts).not.toContain('Помилок: 0')
      expect(mistakesCard.hint).toBeUndefined()
    })

    it('disables the mistakes card and says so when the count failed to load', () => {
      const mistakesCard = findCard({ ...USER_INPUT, mistakeCount: undefined, hasMistakesLoadFailed: true }, 'mistakes')
      expect(mistakesCard.isDisabled).toBe(true)
      expect(mistakesCard.hint).toBe('Не вдалося завантажити помилки')
    })
  })

  describe('guest', () => {
    it('starts the quick quiz right away', () => {
      const quizCard = findCard(GUEST_INPUT, 'quiz')
      expect(quizCard.to).toBe('/quiz/take')
      expect(quizCard.ctaLabel).toBe('Почати квіз')
    })

    it.each([
      ['exam', '/exam'],
      ['mistakes', '/quiz/take?mode=mistakes'],
    ] as const)('asks to register for the %s card and comes back to %s', (mode: PracticeMode, callbackPath: string) => {
      const card = findCard(GUEST_INPUT, mode)
      expect(card.to).toBe(`/register?callbackUrl=${encodeURIComponent(callbackPath)}`)
      expect(card.ctaLabel).toBe('Зареєструватися, щоб почати')
      expect(card.isDisabled ?? false).toBe(false)
    })

    it('shows no mistake count or hint', () => {
      const mistakesCard = findCard({ ...GUEST_INPUT, hasMistakesLoadFailed: true }, 'mistakes')
      expect(mistakesCard.facts).toEqual(['Лише ваші помилки', '10 хв'])
      expect(mistakesCard.hint).toBeUndefined()
    })
  })
})
