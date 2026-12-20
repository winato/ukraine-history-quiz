import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import QuizNav from './QuizNav.vue'
import type { QuizNavProps } from './QuizNav.types'

const DEFAULT_PROPS: QuizNavProps = {
  canGoBack: true,
  canGoNext: true,
  isLastQuestion: false,
  canSubmit: false,
  unansweredQuestionCount: 0,
  isSubmitting: false,
  hasSubmitFailed: false,
  isDisabled: false,
}

const mountNav = (propsOverride: Partial<QuizNavProps> = {}) =>
  mount(QuizNav, { props: { ...DEFAULT_PROPS, ...propsOverride } })

describe('QuizNav', () => {
  it('shows previous and next before the last question, without the finish block', () => {
    const wrapper = mountNav()
    expect(wrapper.find('.quiz-nav__previous').exists()).toBe(true)
    expect(wrapper.find('.quiz-nav__next').exists()).toBe(true)
    expect(wrapper.find('.quiz-nav__submit').exists()).toBe(false)
  })

  it('hides previous on the first question', () => {
    const wrapper = mountNav({ canGoBack: false })
    expect(wrapper.find('.quiz-nav__previous').exists()).toBe(false)
  })

  it('disables next until the current question is answered', () => {
    const wrapper = mountNav({ canGoNext: false })
    expect(wrapper.get('.quiz-nav__next').attributes('disabled')).toBeDefined()
  })

  it('emits previous and next', async () => {
    const wrapper = mountNav()
    await wrapper.get('.quiz-nav__previous').trigger('click')
    await wrapper.get('.quiz-nav__next').trigger('click')
    expect(wrapper.emitted('previous')).toHaveLength(1)
    expect(wrapper.emitted('next')).toHaveLength(1)
  })

  it('on the last question shows submit, disabled until every question is answered', async () => {
    const wrapper = mountNav({ isLastQuestion: true })
    expect(wrapper.find('.quiz-nav__next').exists()).toBe(false)
    expect(wrapper.get('.quiz-nav__submit').attributes('disabled')).toBeDefined()

    await wrapper.setProps({ canSubmit: true })
    await wrapper.get('.quiz-nav__submit').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('shows the pending label while submitting', () => {
    const wrapper = mountNav({ isLastQuestion: true, isSubmitting: true })
    expect(wrapper.get('.quiz-nav__submit').text()).toBe('Відправляємо…')
  })

  it('shows the unanswered count and emits showUnanswered from it', async () => {
    const wrapper = mountNav({ isLastQuestion: true, unansweredQuestionCount: 3 })
    const hint = wrapper.get('.quiz-nav__unanswered-hint')
    expect(hint.text()).toBe('Без відповіді: 3')

    await hint.trigger('click')
    expect(wrapper.emitted('showUnanswered')).toHaveLength(1)
  })

  it('disables every control when disabled', () => {
    const wrapper = mountNav({ isLastQuestion: true, canSubmit: true, unansweredQuestionCount: 1, isDisabled: true })
    const disabledFlags = wrapper.findAll('button').map((button) => button.attributes('disabled') !== undefined)
    expect(disabledFlags).toEqual([true, true, true])
  })

  it('shows the submit error with a retry that emits retry', async () => {
    const wrapper = mountNav({ hasSubmitFailed: true })
    expect(wrapper.get('[role="alert"]').text()).toContain('Не вдалося завершити тест.')

    await wrapper.get('.quiz-nav__retry').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
