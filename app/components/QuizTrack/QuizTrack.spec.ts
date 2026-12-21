import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import QuizTrack from './QuizTrack.vue'
import type { QuizTrackProps } from './QuizTrack.types'

const DEFAULT_PROPS: QuizTrackProps = {
  questionIds: ['q1', 'q2', 'q3'],
  answeredQuestionIds: new Set(['q1', 'q2']),
  currentIndex: 1,
}

const mountTrack = (propsOverride: Partial<QuizTrackProps> = {}) =>
  mount(QuizTrack, { props: { ...DEFAULT_PROPS, ...propsOverride } })

describe('QuizTrack', () => {
  it('renders a labelled nav with one button per question', () => {
    const wrapper = mountTrack()
    expect(wrapper.find('nav').attributes('aria-label')).toBe('Навігація по питаннях')

    const segmentButtons = wrapper.findAll('button')
    expect(segmentButtons).toHaveLength(3)
    expect(segmentButtons.every((segmentButton) => segmentButton.attributes('type') === 'button')).toBe(true)
  })

  it('marks segments as answered or unanswered from the answered ids', () => {
    const wrapper = mountTrack({ currentIndex: 0 })
    const segmentClasses = wrapper.findAll('.quiz-track__segment').map((segment) => segment.classes())

    expect(segmentClasses[0]).toContain('quiz-track__segment--answered')
    expect(segmentClasses[1]).toContain('quiz-track__segment--answered')
    expect(segmentClasses[2]).toContain('quiz-track__segment--unanswered')
  })

  it('adds the active modifier on top of the answer state', () => {
    const wrapper = mountTrack()
    const segments = wrapper.findAll('.quiz-track__segment')

    expect(segments[1]?.classes()).toEqual(
      expect.arrayContaining(['quiz-track__segment--answered', 'quiz-track__segment--active']),
    )
    expect(segments[0]?.classes()).not.toContain('quiz-track__segment--active')
    expect(segments[2]?.classes()).not.toContain('quiz-track__segment--active')
  })

  it('emits select with the clicked question index', async () => {
    const wrapper = mountTrack()
    await wrapper.findAll('button')[2]?.trigger('click')
    await wrapper.findAll('button')[0]?.trigger('click')

    expect(wrapper.emitted('select')).toEqual([[2], [0]])
  })

  it('sets aria-label per answer state and aria-current on the active segment', () => {
    const wrapper = mountTrack()
    const segmentButtons = wrapper.findAll('button')

    expect(segmentButtons.map((segmentButton) => segmentButton.attributes('aria-label'))).toEqual([
      'Питання 1, відповідь надано',
      'Питання 2, відповідь надано',
      'Питання 3, без відповіді',
    ])
    expect(segmentButtons.map((segmentButton) => segmentButton.attributes('aria-current'))).toEqual([
      undefined,
      'step',
      undefined,
    ])
  })

  it('disables every segment and emits nothing when disabled', async () => {
    const wrapper = mountTrack({ isDisabled: true })
    const segmentButtons = wrapper.findAll('button')
    await segmentButtons[2]?.trigger('click')

    expect(segmentButtons.every((segmentButton) => segmentButton.attributes('disabled') !== undefined)).toBe(true)
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('treats an omitted isDisabled as false', () => {
    const wrapper = mountTrack()

    expect(wrapper.props('isDisabled')).toBe(false)
    expect(wrapper.findAll('button').every((segmentButton) => segmentButton.attributes('disabled') === undefined)).toBe(true)
  })
})
