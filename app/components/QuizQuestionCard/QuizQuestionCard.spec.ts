import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import QuizQuestionCard from './QuizQuestionCard.vue'
import type { QuizQuestionCardProps } from './QuizQuestionCard.types'

const DEFAULT_PROPS: QuizQuestionCardProps = {
  question: {
    id: 'q1',
    text: 'Коли Україна проголосила незалежність?',
    difficulty: 'easy',
    category: 'НМТ 2026 Варіант 1',
    options: [{ text: '1989' }, { text: '1991' }, { text: '1993' }, { text: '1995' }],
  },
}

const mountCard = (propsOverride: Partial<QuizQuestionCardProps> = {}) =>
  mount(QuizQuestionCard, {
    props: { ...DEFAULT_PROPS, ...propsOverride },
    slots: { default: '<div class="slotted-nav" />' },
  })

describe('QuizQuestionCard', () => {
  it('renders the question text, category and a difficulty badge with its modifier', () => {
    const wrapper = mountCard()
    expect(wrapper.get('.quiz-question-card__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.get('.quiz-question-card__category').text()).toBe('НМТ 2026 Варіант 1')
    expect(wrapper.get('.quiz-question-card__difficulty').classes()).toContain('quiz-question-card__difficulty--easy')
  })

  it('renders one option per answer with Ukrainian letters', () => {
    const wrapper = mountCard()
    const letters = wrapper.findAll('.quiz-question-card__option-letter').map((letter) => letter.text())
    expect(letters).toEqual(['А', 'Б', 'В', 'Г'])
    expect(wrapper.findAll('.quiz-question-card__option')[1]?.text()).toContain('1991')
  })

  it('marks only the selected option', () => {
    const wrapper = mountCard({ selectedOptionIndex: 2 })
    const selectedFlags = wrapper
      .findAll('.quiz-question-card__option')
      .map((option) => option.classes().includes('quiz-question-card__option--selected'))
    expect(selectedFlags).toEqual([false, false, true, false])
  })

  it('exposes the selection to assistive tech with aria-pressed', () => {
    const wrapper = mountCard({ selectedOptionIndex: 1 })
    const pressedStates = wrapper.findAll('.quiz-question-card__option').map((option) => option.attributes('aria-pressed'))
    expect(pressedStates).toEqual(['false', 'true', 'false', 'false'])
  })

  it('labels the option group with the question heading', () => {
    const wrapper = mountCard()
    const headingId = wrapper.get('.quiz-question-card__question').attributes('id')
    expect(headingId).toBeTruthy()
    expect(wrapper.get('.quiz-question-card__options').attributes('aria-labelledby')).toBe(headingId)
  })

  it('emits select with the option index on click', async () => {
    const wrapper = mountCard()
    await wrapper.findAll('.quiz-question-card__option')[3]?.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([3])
  })

  it('disables every option when disabled', () => {
    const wrapper = mountCard({ isDisabled: true })
    const disabledFlags = wrapper
      .findAll('.quiz-question-card__option')
      .map((option) => option.attributes('disabled') !== undefined)
    expect(disabledFlags).toEqual([true, true, true, true])
  })

  it('renders the default slot inside the card', () => {
    const wrapper = mountCard()
    expect(wrapper.find('.quiz-question-card .slotted-nav').exists()).toBe(true)
  })
})
