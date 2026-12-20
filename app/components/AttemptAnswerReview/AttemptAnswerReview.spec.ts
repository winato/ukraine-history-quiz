import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import type { AnswerDetail } from '~/api/generated/model'
import AttemptAnswerReview from './AttemptAnswerReview.vue'

const CORRECT_ANSWER: AnswerDetail = {
  questionText: 'Коли Україна проголосила незалежність?',
  isCorrect: true,
  correctOptionIndex: 1,
  selectedOptionIndex: 1,
  options: [{ text: '1989' }, { text: '1991' }, { text: '1993' }, { text: '1995' }],
}

const WRONG_ANSWER: AnswerDetail = {
  questionText: 'Яка столиця України?',
  isCorrect: false,
  correctOptionIndex: 2,
  selectedOptionIndex: 0,
  options: [{ text: 'Львів' }, { text: 'Харків' }, { text: 'Київ' }, { text: 'Одеса' }],
}

const mountReview = (answers: Array<AnswerDetail> = [CORRECT_ANSWER, WRONG_ANSWER]) =>
  mount(AttemptAnswerReview, { props: { answers } })

describe('AttemptAnswerReview', () => {
  it('renders one review block per answer with numbered questions', () => {
    const wrapper = mountReview()
    const questionTexts = wrapper.findAll('.attempt-review__answer-question').map((question) => question.text())
    expect(questionTexts).toEqual(['1. Коли Україна проголосила незалежність?', '2. Яка столиця України?'])
  })

  it('marks correct and wrong answers with modifiers', () => {
    const wrapper = mountReview()
    const [correctAnswer, wrongAnswer] = wrapper.findAll('.attempt-review__answer')
    expect(correctAnswer?.classes()).toContain('attempt-review__answer--correct')
    expect(correctAnswer?.find('.attempt-review__answer-icon').text()).toBe('✓')
    expect(wrongAnswer?.classes()).toContain('attempt-review__answer--wrong')
    expect(wrongAnswer?.find('.attempt-review__answer-icon').text()).toBe('✗')
  })

  it('highlights the correct option and the wrongly selected option', () => {
    const wrapper = mountReview()
    const options = wrapper.findAll('.attempt-review__answer')[1]?.findAll('.attempt-review__option') ?? []
    expect(options[0]?.classes()).toContain('attempt-review__option--wrong')
    expect(options[0]?.find('.attempt-review__option-strikethrough').exists()).toBe(true)
    expect(options[2]?.classes()).toContain('attempt-review__option--correct')
    expect(options[2]?.find('.attempt-review__option-tag').text()).toBe('правильно')
    expect(options[1]?.classes()).toContain('attempt-review__option--neutral')
  })

  it('renders Ukrainian option letters', () => {
    const wrapper = mountReview()
    const letters = wrapper.find('.attempt-review__answer').findAll('.attempt-review__option-letter').map((letter) => letter.text())
    expect(letters).toEqual(['А', 'Б', 'В', 'Г'])
  })

  it('does not mark answered questions as unanswered', () => {
    const wrapper = mountReview()
    expect(wrapper.find('.attempt-review__no-answer').exists()).toBe(false)
  })

  it('marks an unanswered question and highlights only its correct option', () => {
    const wrapper = mountReview([CORRECT_ANSWER, { ...WRONG_ANSWER, selectedOptionIndex: null }])
    const unansweredBlock = wrapper.findAll('.attempt-review__answer')[1]

    expect(unansweredBlock?.find('.attempt-review__no-answer').text()).toBe('Без відповіді')
    expect(unansweredBlock?.findAll('.attempt-review__option--wrong')).toHaveLength(0)
    expect(unansweredBlock?.findAll('.attempt-review__option--correct')).toHaveLength(1)
  })
})
