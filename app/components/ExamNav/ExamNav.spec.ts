import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamNav from './ExamNav.vue'
import type { ExamNavProps } from './ExamNav.types'

const PROPS: ExamNavProps = {
  sections: [
    { type: 'single', firstTaskNumber: 1, lastTaskNumber: 2, taskNumbers: [1, 2] },
    { type: 'matching', firstTaskNumber: 3, lastTaskNumber: 3, taskNumbers: [3] },
  ],
  answerStates: { 1: 'answered', 2: 'empty', 3: 'partial' },
  currentTaskNumber: 2,
  isDisabled: false,
}

const mountNav = (propsOverride: Partial<ExamNavProps> = {}) => mount(ExamNav, { props: { ...PROPS, ...propsOverride } })

describe('ExamNav', () => {
  it('groups task buttons by section with their titles', () => {
    const wrapper = mountNav()
    expect(wrapper.findAll('.exam-nav__section-title').map((title) => title.text())).toEqual([
      '1–2 · Одна правильна відповідь',
      '3–3 · Встановлення відповідності',
    ])
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['1', '2', '3'])
  })

  it('labels each task with its answer state and marks the current one', () => {
    const buttons = mountNav().findAll('button')
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual([
      'Завдання 1, є відповідь',
      'Завдання 2, без відповіді',
      'Завдання 3, відповідь неповна',
    ])
    expect(buttons[1]?.attributes('aria-current')).toBe('step')
    expect(buttons[2]?.classes()).toContain('exam-nav__task--partial')
  })

  it('emits the picked task number', async () => {
    const wrapper = mountNav()
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([[3]])
  })

  it('disables the buttons', () => {
    expect(mountNav({ isDisabled: true }).findAll('button').every((button) => button.attributes('disabled') !== undefined)).toBe(true)
  })
})
