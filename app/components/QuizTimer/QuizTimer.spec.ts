import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import QuizTimer from './QuizTimer.vue'
import type { QuizTimerState } from './QuizTimer.types'

const mountTimer = (remainingSeconds: number) => mount(QuizTimer, { props: { remainingSeconds } })

const announcementText = (wrapper: ReturnType<typeof mountTimer>): string =>
  wrapper.find('.quiz-timer__announcement').text()

describe('QuizTimer', () => {
  it.each([
    [600, '10:00'],
    [599, '09:59'],
    [65, '01:05'],
    [9, '00:09'],
    [0, '00:00'],
  ])('formats %i seconds as %s', (remainingSeconds, expectedTime) => {
    expect(mountTimer(remainingSeconds).find('.quiz-timer__time').text()).toBe(expectedTime)
  })

  it.each<[number, QuizTimerState]>([
    [600, 'normal'],
    [180, 'normal'],
    [179, 'warning'],
    [60, 'warning'],
    [59, 'danger'],
    [11, 'danger'],
    [10, 'critical'],
    [0, 'critical'],
  ])('at %i seconds has the %s modifier only', (remainingSeconds, expectedState) => {
    const stateModifiers = mountTimer(remainingSeconds)
      .classes()
      .filter((className) => className.startsWith('quiz-timer--'))
    expect(stateModifiers).toEqual([`quiz-timer--${expectedState}`])
  })

  it('exposes the time as a labelled timer', () => {
    const timeElement = mountTimer(600).find('.quiz-timer__time')
    expect(timeElement.attributes('role')).toBe('timer')
    expect(timeElement.attributes('aria-label')).toBe('Залишилось часу')
  })

  it('has a polite live region that is silent on load', () => {
    const wrapper = mountTimer(120)
    expect(wrapper.find('.quiz-timer__announcement').attributes('aria-live')).toBe('polite')
    expect(announcementText(wrapper)).toBe('')
  })

  it('announces each threshold once, when it is crossed', async () => {
    const wrapper = mountTimer(181)
    const announcementsBySecond = await [180, 179, 178, 60, 59, 58, 11, 10, 9, 1, 0].reduce<Promise<Array<string>>>(
      async (previousAnnouncements, remainingSeconds) => {
        const announcements = await previousAnnouncements
        await wrapper.setProps({ remainingSeconds })
        return [...announcements, announcementText(wrapper)]
      },
      Promise.resolve([]),
    )

    expect(announcementsBySecond).toEqual([
      '',
      'Залишилось 3 хвилини',
      'Залишилось 3 хвилини',
      'Залишилось 3 хвилини',
      'Залишилась 1 хвилина',
      'Залишилась 1 хвилина',
      'Залишилась 1 хвилина',
      'Залишилось 10 секунд',
      'Залишилось 10 секунд',
      'Залишилось 10 секунд',
      'Час вийшов',
    ])
  })
})
