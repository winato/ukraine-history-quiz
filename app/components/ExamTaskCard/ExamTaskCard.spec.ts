import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamAnswerGrid from '~/components/ExamAnswerGrid/ExamAnswerGrid.vue'
import ExamTaskMultiple from '~/components/ExamTaskMultiple/ExamTaskMultiple.vue'
import ExamTaskSingle from '~/components/ExamTaskSingle/ExamTaskSingle.vue'
import ExamTaskStem from '~/components/ExamTaskStem/ExamTaskStem.vue'
import type { ExamAnswer, ExamTask } from '~/api/generated/model'
import ExamTaskCard from './ExamTaskCard.vue'
import type { ExamTaskCardProps } from './ExamTaskCard.types'

const STEM = [{ kind: 'text' as const, text: 'Умова завдання' }]

const SINGLE_TASK: ExamTask = {
  number: 2,
  type: 'single',
  stem: STEM,
  maxPoints: 1,
  options: [{ text: 'снем.' }, { text: 'погост.' }, { text: 'закуп.' }, { text: 'полюддя.' }],
}
const MATCHING_TASK: ExamTask = {
  number: 21,
  type: 'matching',
  stem: STEM,
  maxPoints: 4,
  items: ['Пункт 1', 'Пункт 2', 'Пункт 3', 'Пункт 4'],
  options: ['Варіант А', 'Варіант Б', 'Варіант В', 'Варіант Г', 'Варіант Д'],
}
const ORDERING_TASK: ExamTask = {
  number: 25,
  type: 'ordering',
  stem: STEM,
  maxPoints: 3,
  events: [{ text: 'Подія А' }, { text: 'Подія Б' }, { text: 'Подія В' }, { text: 'Подія Г' }],
}
const MULTIPLE_TASK: ExamTask = {
  number: 28,
  type: 'multiple',
  stem: STEM,
  maxPoints: 3,
  options: ['1', '2', '3', '4', '5', '6', '7'].map((optionNumber) => `Варіант ${optionNumber}`),
}

const mountCard = (props: ExamTaskCardProps) =>
  mount(ExamTaskCard, {
    props,
    global: {
      components: { ExamAnswerGrid, ExamTaskMultiple, ExamTaskSingle, ExamTaskStem },
      stubs: { ExamImage: { props: ['image'], template: '<img :alt="image.alt">' } },
    },
  })

describe('ExamTaskCard', () => {
  it('shows the task number, its points and the stem', () => {
    const wrapper = mountCard({ task: SINGLE_TASK, answer: { taskNumber: 2, type: 'single', optionIndex: null }, isDisabled: false })
    expect(wrapper.find('h2').text()).toBe('Завдання 2')
    expect(wrapper.text()).toContain('1 бал')
    expect(wrapper.text()).toContain('Умова завдання')
  })

  it('emits a single answer', async () => {
    const wrapper = mountCard({ task: SINGLE_TASK, answer: { taskNumber: 2, type: 'single', optionIndex: null }, isDisabled: false })
    await wrapper.findAll('input[type="radio"]')[3]!.trigger('change')
    expect(wrapper.emitted('answer')).toEqual([[{ taskNumber: 2, type: 'single', optionIndex: 3 }]])
  })

  it('renders matching items, options and a 4 × 5 grid, and emits the slots', async () => {
    const answer: ExamAnswer = { taskNumber: 21, type: 'matching', optionIndexes: [null, null, null, null] }
    const wrapper = mountCard({ task: MATCHING_TASK, answer, isDisabled: false })

    expect(wrapper.text()).toContain('Пункт 3')
    expect(wrapper.text()).toContain('Варіант Д')
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(20)

    await wrapper.get('input[aria-label="2 — Д"]').trigger('change')
    expect(wrapper.emitted('answer')).toEqual([[{ ...answer, optionIndexes: [null, 4, null, null] }]])
  })

  it('renders ordering events and a 4 × 4 grid, and emits the order', async () => {
    const answer: ExamAnswer = { taskNumber: 25, type: 'ordering', eventIndexes: [2, null, null, null] }
    const wrapper = mountCard({ task: ORDERING_TASK, answer, isDisabled: false })

    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(16)
    await wrapper.get('input[aria-label="4 — Б"]').trigger('change')
    expect(wrapper.emitted('answer')).toEqual([[{ ...answer, eventIndexes: [2, null, null, 1] }]])
  })

  it('emits marked options of a multiple-choice task', async () => {
    const answer: ExamAnswer = { taskNumber: 28, type: 'multiple', markedOptionIndexes: [0] }
    const wrapper = mountCard({ task: MULTIPLE_TASK, answer, isDisabled: false })
    await wrapper.findAll('input[type="checkbox"]')[5]!.trigger('change')
    expect(wrapper.emitted('answer')).toEqual([[{ ...answer, markedOptionIndexes: [0, 5] }]])
  })

  it('clears an answer back to empty', async () => {
    const answer: ExamAnswer = { taskNumber: 25, type: 'ordering', eventIndexes: [2, null, null, null] }
    const wrapper = mountCard({ task: ORDERING_TASK, answer, isDisabled: false })

    await wrapper.get('.exam-task-card__clear').trigger('click')

    expect(wrapper.emitted('answer')).toEqual([[{ taskNumber: 25, type: 'ordering', eventIndexes: [null, null, null, null] }]])
  })

  it('offers no clearing for an empty answer and emits nothing while disabled', async () => {
    const emptyWrapper = mountCard({ task: SINGLE_TASK, answer: { taskNumber: 2, type: 'single', optionIndex: null }, isDisabled: false })
    expect(emptyWrapper.find('.exam-task-card__clear').exists()).toBe(false)

    const lockedWrapper = mountCard({ task: SINGLE_TASK, answer: { taskNumber: 2, type: 'single', optionIndex: 1 }, isDisabled: true })
    await lockedWrapper.findAll('input[type="radio"]')[0]!.trigger('change')
    expect(lockedWrapper.emitted('answer')).toBeUndefined()
  })
})
