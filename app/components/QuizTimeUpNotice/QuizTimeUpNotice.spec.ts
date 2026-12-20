import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import QuizTimeUpNotice from './QuizTimeUpNotice.vue'

describe('QuizTimeUpNotice', () => {
  it('says the answers are being sent, without a retry', () => {
    const wrapper = mount(QuizTimeUpNotice, { props: { hasSubmitFailed: false } })
    expect(wrapper.get('.quiz-time-up-notice__title').text()).toBe('Час вийшов')
    expect(wrapper.get('.quiz-time-up-notice__text').text()).toBe('Відправляємо ваші відповіді…')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('is a status region, so its changing message is announced', () => {
    const wrapper = mount(QuizTimeUpNotice, { props: { hasSubmitFailed: false } })
    expect(wrapper.get('.quiz-time-up-notice').attributes('role')).toBe('status')
  })

  it('after a failed submit offers a retry that emits retry', async () => {
    const wrapper = mount(QuizTimeUpNotice, { props: { hasSubmitFailed: true } })
    expect(wrapper.get('.quiz-time-up-notice__text').text()).toContain('Не вдалося відправити відповіді')

    await wrapper.get('.quiz-time-up-notice__retry').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
