import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import AppHeader from './AppHeader.vue'

describe('AppHeader', () => {
  it('mounts without errors', () => {
    const wrapper = mount(AppHeader)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders left slot content', () => {
    const wrapper = mount(AppHeader, {
      slots: { left: '<span class="test-left">Left</span>' },
    })
    expect(wrapper.find('.test-left').exists()).toBe(true)
  })

  it('renders right slot content', () => {
    const wrapper = mount(AppHeader, {
      slots: { right: '<span class="test-right">Right</span>' },
    })
    expect(wrapper.find('.test-right').exists()).toBe(true)
  })

  it('applies custom maxWidth to inner div', () => {
    const wrapper = mount(AppHeader, { props: { maxWidth: '680px' } })
    expect(wrapper.find('.app-header__inner').attributes('style')).toContain('680px')
  })

  it('defaults maxWidth to 900px when not provided', () => {
    const wrapper = mount(AppHeader)
    expect(wrapper.find('.app-header__inner').attributes('style')).toContain('900px')
  })
})
