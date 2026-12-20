import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskSingle from './ExamTaskSingle.vue'
import type { ExamTaskSingleProps } from './ExamTaskSingle.types'

const PROPS: ExamTaskSingleProps = {
  taskNumber: 2,
  options: [{ text: 'снем.' }, { text: 'погост.' }, { text: 'закуп.' }, { text: 'полюддя.' }],
  selectedOptionIndex: null,
  isDisabled: false,
}

const IMAGE_STUB = { props: ['image'], template: '<img :alt="image.alt">' }

const mountSingle = (propsOverride: Partial<ExamTaskSingleProps> = {}) =>
  mount(ExamTaskSingle, { props: { ...PROPS, ...propsOverride }, global: { stubs: { ExamImage: IMAGE_STUB } } })

describe('ExamTaskSingle', () => {
  it('renders one radio per option with its letter, grouped by task', () => {
    const radios = mountSingle().findAll('input[type="radio"]')
    expect(radios).toHaveLength(4)
    expect(radios.every((radio) => radio.attributes('name') === 'exam-task-2')).toBe(true)
    expect(mountSingle().text()).toContain('Варіант Г')
  })

  it('emits the picked option index', async () => {
    const wrapper = mountSingle()
    await wrapper.findAll('input[type="radio"]')[3]!.trigger('change')
    expect(wrapper.emitted('select')).toEqual([[3]])
  })

  it('checks the selected option', () => {
    const radios = mountSingle({ selectedOptionIndex: 1 }).findAll<HTMLInputElement>('input[type="radio"]')
    expect(radios.map((radio) => radio.element.checked)).toEqual([false, true, false, false])
  })

  it('renders image options', () => {
    const wrapper = mountSingle({
      options: [0, 1, 2, 3].map((optionIndex) => ({ image: { src: `task-${optionIndex}.webp`, alt: `Ілюстрація ${optionIndex}` } })),
    })
    expect(wrapper.findAll('img')).toHaveLength(4)
    expect(wrapper.classes()).toContain('exam-task-single--images')
  })

  it('disables every option', () => {
    expect(mountSingle({ isDisabled: true }).find('fieldset').attributes('disabled')).toBeDefined()
  })
})
