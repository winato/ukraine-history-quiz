import { mount, type ComponentMountingOptions } from '@vue/test-utils'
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

  describe('back link', () => {
    const mountWithBackLink = (options: Pick<ComponentMountingOptions<typeof AppHeader>, 'props' | 'slots'>) =>
      mount(AppHeader, {
        ...options,
        global: { stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
      })

    it('links to `backTo` with an arrow before the label', () => {
      const backLink = mountWithBackLink({ props: { backTo: '/quiz', backLabel: 'Всі тести' } }).find('.app-header__back')
      expect(backLink.attributes('href')).toBe('/quiz')
      expect(backLink.text()).toBe('← Всі тести')
    })

    it('renders no link without `backTo`', () => {
      expect(mountWithBackLink({ props: { backLabel: 'Назад' } }).find('a').exists()).toBe(false)
    })

    it('is replaced by the left slot', () => {
      const wrapper = mountWithBackLink({ props: { backTo: '/quiz', backLabel: 'Назад' }, slots: { left: 'Лого' } })
      expect(wrapper.find('.app-header__back').exists()).toBe(false)
      expect(wrapper.text()).toBe('Лого')
    })
  })
})
