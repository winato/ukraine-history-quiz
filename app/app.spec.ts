import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import App from './app.vue'

const mountApp = () =>
  mount(App, {
    global: {
      stubs: {
        NuxtLayout: { template: '<div class="layout-stub"><slot /></div>' },
        NuxtPage: { template: '<div class="page-stub" />' },
      },
    },
  })

describe('App', () => {
  it('renders the layout wrapper', () => {
    const wrapper = mountApp()
    expect(wrapper.find('.layout-stub').exists()).toBe(true)
  })

  it('renders the current page inside the layout', () => {
    const wrapper = mountApp()
    expect(wrapper.find('.layout-stub .page-stub').exists()).toBe(true)
  })
})
