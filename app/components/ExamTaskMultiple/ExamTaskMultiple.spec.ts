import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskMultiple from './ExamTaskMultiple.vue'
import type { ExamTaskMultipleProps } from './ExamTaskMultiple.types'

const PROPS: ExamTaskMultipleProps = {
  options: ['Перший', 'Другий', 'Третій', 'Четвертий', 'Пʼятий', 'Шостий', 'Сьомий'],
  markedOptionIndexes: [],
  isDisabled: false,
}

const mountMultiple = (propsOverride: Partial<ExamTaskMultipleProps> = {}) =>
  mount(ExamTaskMultiple, { props: { ...PROPS, ...propsOverride } })

const findCheckboxes = (wrapper: ReturnType<typeof mountMultiple>) =>
  wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')

describe('ExamTaskMultiple', () => {
  it('renders seven numbered checkboxes', () => {
    const wrapper = mountMultiple()
    expect(findCheckboxes(wrapper)).toHaveLength(7)
    expect(wrapper.text()).toContain('позначено 0 з 3')
  })

  it('emits the marked options, sorted, when one is added', async () => {
    const wrapper = mountMultiple({ markedOptionIndexes: [4] })
    await findCheckboxes(wrapper)[1]!.trigger('change')
    expect(wrapper.emitted('change')).toEqual([[[1, 4]]])
  })

  it('emits without an option when it is unmarked', async () => {
    const wrapper = mountMultiple({ markedOptionIndexes: [1, 4] })
    await findCheckboxes(wrapper)[4]!.trigger('change')
    expect(wrapper.emitted('change')).toEqual([[[1]]])
  })

  it('locks the unmarked options once three are marked', () => {
    const checkboxes = findCheckboxes(mountMultiple({ markedOptionIndexes: [0, 2, 6] }))
    expect(checkboxes.map((checkbox) => checkbox.element.disabled)).toEqual([false, true, false, true, true, true, false])
    expect(checkboxes.map((checkbox) => checkbox.element.checked)).toEqual([true, false, true, false, false, false, true])
  })
})
