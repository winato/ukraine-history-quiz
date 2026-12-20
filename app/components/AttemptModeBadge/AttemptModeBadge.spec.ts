import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AttemptModeBadge from './AttemptModeBadge.vue'

describe('AttemptModeBadge', () => {
  it('marks a mistakes-mode attempt', () => {
    const wrapper = mount(AttemptModeBadge, { props: { mode: 'mistakes' } })
    expect(wrapper.find('.attempt-mode-badge').text()).toBe('Помилки')
  })

  it('renders nothing for a random attempt', () => {
    const wrapper = mount(AttemptModeBadge, { props: { mode: 'random' } })
    expect(wrapper.find('.attempt-mode-badge').exists()).toBe(false)
  })
})
