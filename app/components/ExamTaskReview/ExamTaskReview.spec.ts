import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskStem from '~/components/ExamTaskStem/ExamTaskStem.vue'
import type { ExamTaskReview as ExamTaskReviewData } from '~/api/generated/model'
import ExamTaskReview from './ExamTaskReview.vue'

const STEM = [{ kind: 'text' as const, text: 'Умова' }]

const mountReview = (review: ExamTaskReviewData) =>
  mount(ExamTaskReview, {
    props: { review },
    global: { components: { ExamTaskStem }, stubs: { ExamImage: { props: ['image'], template: '<img :alt="image.alt">' } } },
  })

describe('ExamTaskReview', () => {
  it('marks the picked wrong option and the correct one of a single-choice task', () => {
    const wrapper = mountReview({
      number: 2,
      type: 'single',
      stem: STEM,
      maxPoints: 1,
      points: 0,
      options: [{ text: 'снем.' }, { text: 'погост.' }, { text: 'закуп.' }, { text: 'полюддя.' }],
      selectedOptionIndex: 1,
      correctOptionIndex: 3,
    })

    expect(wrapper.classes()).toContain('exam-task-review--none')
    expect(wrapper.find('.exam-task-review__points').text()).toBe('0 / 1 бал')
    const options = wrapper.findAll('.exam-task-review__option')
    expect(options[1]?.classes()).toContain('exam-task-review__option--wrong')
    expect(options[1]?.text()).toContain('ваша відповідь')
    expect(options[3]?.classes()).toContain('exam-task-review__option--correct')
  })

  it('shows matching answer and key as answer-sheet pairs', () => {
    const wrapper = mountReview({
      number: 21,
      type: 'matching',
      stem: STEM,
      maxPoints: 4,
      points: 2,
      items: ['Пункт 1', 'Пункт 2', 'Пункт 3', 'Пункт 4'],
      options: ['А', 'Б', 'В', 'Г', 'Д'],
      selectedOptionIndexes: [3, 0, null, 0],
      correctOptionIndexes: [3, 0, 4, 1],
    })

    expect(wrapper.classes()).toContain('exam-task-review--partial')
    expect(wrapper.find('dl').text()).toContain('1–Г, 2–А, 3–—, 4–А')
    expect(wrapper.find('dl').text()).toContain('1–Г, 2–А, 3–Д, 4–Б')
  })

  it('shows the ordering answer and key', () => {
    const wrapper = mountReview({
      number: 25,
      type: 'ordering',
      stem: STEM,
      maxPoints: 3,
      points: 3,
      events: [{ text: 'Подія А' }, { text: 'Подія Б' }, { text: 'Подія В' }, { text: 'Подія Г' }],
      selectedEventIndexes: [2, 0, 3, 1],
      correctEventIndexes: [2, 0, 3, 1],
    })

    expect(wrapper.classes()).toContain('exam-task-review--full')
    expect(wrapper.text()).toContain('Подія Г')
    expect(wrapper.find('dl').text()).toContain('1–В, 2–А, 3–Г, 4–Б')
  })

  it('marks every picked and correct option of a multiple-choice task', () => {
    const wrapper = mountReview({
      number: 28,
      type: 'multiple',
      stem: STEM,
      maxPoints: 3,
      points: 1,
      options: ['1', '2', '3', '4', '5', '6', '7'],
      markedOptionIndexes: [0, 3],
      correctOptionIndexes: [1, 3, 6],
    })

    const options = wrapper.findAll('.exam-task-review__option')
    expect(options.filter((option) => option.classes('exam-task-review__option--correct'))).toHaveLength(3)
    expect(options[0]?.classes()).toContain('exam-task-review__option--wrong')
    expect(options[3]?.text()).toContain('ваша відповідь')
  })
})
