import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamAnswerGrid from './ExamAnswerGrid.vue'
import type { ExamAnswerGridProps } from './ExamAnswerGrid.types'

const PROPS: ExamAnswerGridProps = {
  gridId: 'exam-task-21',
  caption: 'Бланк відповідей',
  rowLabels: ['1', '2', '3', '4'],
  columnLabels: ['А', 'Б', 'В', 'Г', 'Д'],
  selectedColumns: [null, 1, null, null],
  isDisabled: false,
}

const mountGrid = (propsOverride: Partial<ExamAnswerGridProps> = {}) =>
  mount(ExamAnswerGrid, { props: { ...PROPS, ...propsOverride } })

const findCell = (wrapper: ReturnType<typeof mountGrid>, ariaLabel: string) =>
  wrapper.get<HTMLInputElement>(`input[aria-label="${ariaLabel}"]`)

describe('ExamAnswerGrid', () => {
  it('renders a radio group per row with one cell per column', () => {
    const wrapper = mountGrid()
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(20)
    expect(findCell(wrapper, '3 — Д').attributes('name')).toBe('exam-task-21-row-2')
    expect(findCell(wrapper, '2 — Б').element.checked).toBe(true)
  })

  it('emits all slots with the picked row changed', async () => {
    const wrapper = mountGrid()
    await findCell(wrapper, '1 — Г').trigger('change')
    expect(wrapper.emitted('change')).toEqual([[[3, 1, null, null]]])
  })

  it('allows the same letter in several rows', async () => {
    const wrapper = mountGrid()
    await findCell(wrapper, '4 — Б').trigger('change')
    expect(wrapper.emitted('change')).toEqual([[[null, 1, null, 1]]])
  })

  it('disables every cell', () => {
    const radios = mountGrid({ isDisabled: true }).findAll('input[type="radio"]')
    expect(radios.every((radio) => radio.attributes('disabled') !== undefined)).toBe(true)
  })
})
