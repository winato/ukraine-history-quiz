import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { ScoreLevel } from '~/utils/score'
import AttemptResultSummary from './AttemptResultSummary.vue'
import type { AttemptResultSummaryProps } from './AttemptResultSummary.types'

const mountSummary = (props: Partial<AttemptResultSummaryProps> = {}, slots: Record<string, string> = {}) =>
  mount(AttemptResultSummary, {
    props: {
      label: 'Ваш результат',
      scoreText: '85%',
      scoreLevel: 'high',
      finishReason: 'submitted',
      completedAt: '2026-01-15T10:30:00.000Z',
      ...props,
    },
    slots: { detail: '17 із 20 правильно', ...slots },
  })

describe('AttemptResultSummary', () => {
  it('shows the label, score, detail and completion date', () => {
    const wrapper = mountSummary()
    expect(wrapper.find('.attempt-result-summary__label').text()).toBe('Ваш результат')
    expect(wrapper.find('h1').text()).toBe('85%')
    expect(wrapper.find('.attempt-result-summary__detail').text()).toBe('17 із 20 правильно')
    expect(wrapper.find('.attempt-result-summary__date').text()).toContain('2026')
  })

  it('names the section by its score', () => {
    const wrapper = mountSummary()
    expect(wrapper.find('section').attributes('aria-labelledby')).toBe(wrapper.find('h1').attributes('id'))
  })

  it.each<ScoreLevel>(['high', 'mid', 'low'])('colours a %s score', (scoreLevel: ScoreLevel) => {
    expect(mountSummary({ scoreLevel }).find('h1').classes()).toContain(`attempt-result-summary__score--${scoreLevel}`)
  })

  it('explains a timeout, and only a timeout', () => {
    expect(mountSummary().find('.attempt-result-summary__timeout-note').exists()).toBe(false)
    expect(mountSummary({ finishReason: 'timeout' }).find('.attempt-result-summary__timeout-note').text()).toBe(
      'Час вийшов: зараховано відповіді, збережені до завершення часу',
    )
  })

  it('renders the progress line, the content and the actions in this order', () => {
    const wrapper = mountSummary(
      { finishReason: 'timeout' },
      { progress: '<p>прогрес</p>', default: '<p>таблиця</p>', actions: '<a>далі</a>' },
    )
    expect(wrapper.text()).toMatch(/правильно.*прогрес.*Час вийшов.*2026.*таблиця.*далі/s)
    expect(wrapper.find('.attempt-result-summary__actions').text()).toBe('далі')
  })

  it('leaves out the actions block without actions', () => {
    expect(mountSummary().find('.attempt-result-summary__actions').exists()).toBe(false)
  })
})
