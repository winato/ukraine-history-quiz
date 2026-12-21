import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskStem from '~/components/ExamTaskStem/ExamTaskStem.vue'
import type { ExamTaskReview as ExamTaskReviewData } from '~/api/generated/model'
import ExamTaskReview from './ExamTaskReview.vue'
import { EXAM_IMAGE_STUB, MATCHING_TASK, MULTIPLE_TASK, ORDERING_TASK, SINGLE_TASK } from '~~/tests/unit/exam-task-fixtures'

const mountReview = (review: ExamTaskReviewData) =>
  mount(ExamTaskReview, {
    props: { review },
    global: { components: { ExamTaskStem }, stubs: { ExamImage: EXAM_IMAGE_STUB } },
  })

describe('ExamTaskReview', () => {
  it('marks the picked wrong option and the correct one of a single-choice task', () => {
    const wrapper = mountReview({
      ...SINGLE_TASK,
      points: 0,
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
      ...MATCHING_TASK,
      points: 2,
      selectedOptionIndexes: [3, 0, null, 0],
      correctOptionIndexes: [3, 0, 4, 1],
    })

    expect(wrapper.classes()).toContain('exam-task-review--partial')
    expect(wrapper.find('dl').text()).toContain('1–Г, 2–А, 3–—, 4–А')
    expect(wrapper.find('dl').text()).toContain('1–Г, 2–А, 3–Д, 4–Б')
  })

  it('shows the ordering answer and key', () => {
    const wrapper = mountReview({
      ...ORDERING_TASK,
      points: 3,
      selectedEventIndexes: [2, 0, 3, 1],
      correctEventIndexes: [2, 0, 3, 1],
    })

    expect(wrapper.classes()).toContain('exam-task-review--full')
    expect(wrapper.text()).toContain('Подія Г')
    expect(wrapper.find('dl').text()).toContain('1–В, 2–А, 3–Г, 4–Б')
  })

  it('marks every picked and correct option of a multiple-choice task', () => {
    const wrapper = mountReview({
      ...MULTIPLE_TASK,
      points: 1,
      markedOptionIndexes: [0, 3],
      correctOptionIndexes: [1, 3, 6],
    })

    const options = wrapper.findAll('.exam-task-review__option')
    expect(options.filter((option) => option.classes('exam-task-review__option--correct'))).toHaveLength(3)
    expect(options[0]?.classes()).toContain('exam-task-review__option--wrong')
    expect(options[3]?.text()).toContain('ваша відповідь')
  })
})
