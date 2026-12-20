import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import AttemptFinishInfo from './AttemptFinishInfo.vue'
import type { AttemptFinishInfoProps } from './AttemptFinishInfo.types'

const SUBMITTED_PROPS: AttemptFinishInfoProps = {
  finishReason: 'submitted',
  startedAt: '2026-01-15T10:00:00.000Z',
  completedAt: '2026-01-15T10:04:12.000Z',
}

const mountInfo = (props: AttemptFinishInfoProps) => mount(AttemptFinishInfo, { props })

describe('AttemptFinishInfo', () => {
  it('shows the time spent on a submitted attempt', () => {
    const wrapper = mountInfo(SUBMITTED_PROPS)
    expect(wrapper.find('[aria-hidden="true"]').text()).toBe('за 4:12')
    expect(wrapper.find('time').attributes('datetime')).toBe('PT4M12S')
  })

  it('gives screen readers the duration in words', () => {
    const wrapper = mountInfo(SUBMITTED_PROPS)
    expect(wrapper.find('.attempt-finish-info__spoken').text()).toBe('Час проходження: 4 хвилини 12 секунд')
  })

  it('shows a text mark instead of the duration for a timed-out attempt', () => {
    const wrapper = mountInfo({ ...SUBMITTED_PROPS, finishReason: 'timeout', completedAt: '2026-01-15T10:10:00.000Z' })
    expect(wrapper.text()).toBe('Час вийшов')
    expect(wrapper.classes()).toContain('attempt-finish-info--timeout')
    expect(wrapper.find('time').exists()).toBe(false)
  })

  it('renders nothing for a legacy attempt without a start date', () => {
    const { startedAt: _omittedStartedAt, ...legacyProps } = SUBMITTED_PROPS
    const wrapper = mountInfo(legacyProps)
    expect(wrapper.find('.attempt-finish-info').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
