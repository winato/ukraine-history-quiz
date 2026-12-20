import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

import AppLogo from './AppLogo.vue'

const authStatus = ref('unauthenticated')

vi.stubGlobal('useAuth', () => ({ status: authStatus }))

const mountLogo = () =>
  mount(AppLogo, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

describe('AppLogo', () => {
  beforeEach(() => {
    authStatus.value = 'unauthenticated'
  })

  it('renders the flag and the brand name', () => {
    const wrapper = mountLogo()
    expect(wrapper.find('.app-logo__flag').text()).toBe('🇺🇦')
    expect(wrapper.find('.app-logo__brand').text()).toBe('Ukraine History Quiz')
  })

  it('links to / when unauthenticated', () => {
    const wrapper = mountLogo()
    expect(wrapper.find('a').attributes('href')).toBe('/')
  })

  it('links to / while the session is loading', () => {
    authStatus.value = 'loading'
    const wrapper = mountLogo()
    expect(wrapper.find('a').attributes('href')).toBe('/')
  })

  it('links to /dashboard when authenticated', () => {
    authStatus.value = 'authenticated'
    const wrapper = mountLogo()
    expect(wrapper.find('a').attributes('href')).toBe('/dashboard')
  })
})
