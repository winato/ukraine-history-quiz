import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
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

enableAutoUnmount(afterEach)

const mountNav = (propsOverride: Partial<ExamNavProps> = {}) =>
  // Focus works only in the document
  mount(ExamNav, { props: { ...PROPS, ...propsOverride }, attachTo: document.body })

describe('ExamNav', () => {
  it('groups task buttons by section with their titles', () => {
    const wrapper = mountNav()
    expect(wrapper.findAll('.exam-nav__section-title').map((title) => title.text())).toEqual([
      '1–2 · Одна правильна відповідь',
      '3–3 · Встановлення відповідності',
    ])
    expect(wrapper.findAll('.exam-nav__task').map((button) => button.text())).toEqual(['1', '2', '3'])
  })

  it('labels each task with its answer state and marks the current one', () => {
    const buttons = mountNav().findAll('.exam-nav__task')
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
    await wrapper.findAll('.exam-nav__task')[2]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([[3]])
  })

  it('counts only fully answered tasks', async () => {
    const wrapper = mountNav()
    expect(wrapper.find('.exam-nav__count').text()).toBe('Відповіді: 1 із 3')
    expect(wrapper.find('.exam-nav__toggle').text()).toBe('Відповіді: 1 із 3')

    await wrapper.setProps({ answerStates: { 1: 'answered', 2: 'empty', 3: 'answered' } })
    expect(wrapper.find('.exam-nav__toggle').text()).toBe('Відповіді: 2 із 3')
  })

  it('is collapsed at first and toggles the task list', async () => {
    const wrapper = mountNav()
    const toggle = wrapper.find('.exam-nav__toggle')
    const taskList = wrapper.find('.exam-nav__sections')
    expect(toggle.attributes('aria-controls')).toBe(taskList.attributes('id'))
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(taskList.classes()).not.toContain('exam-nav__sections--expanded')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(taskList.classes()).toContain('exam-nav__sections--expanded')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
  })

  it('collapses after a pick and moves focus to the toggle', async () => {
    const wrapper = mountNav()
    const toggle = wrapper.find('.exam-nav__toggle')
    await toggle.trigger('click')
    await wrapper.findAll('.exam-nav__task')[0]!.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle.element)
  })

  it('disables the task buttons of a locked attempt, but not the toggle', () => {
    const wrapper = mountNav({ isDisabled: true })
    expect(wrapper.findAll('.exam-nav__task').every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    expect(wrapper.find('.exam-nav__toggle').attributes('disabled')).toBeUndefined()
  })
})
