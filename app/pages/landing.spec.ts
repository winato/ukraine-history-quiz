import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick, ref, watchEffect } from 'vue'

const authStatus = ref('unauthenticated')
const mockNavigateTo = vi.fn()

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('watchEffect', watchEffect)
vi.stubGlobal('navigateTo', mockNavigateTo)
vi.stubGlobal('useAuth', () => ({ status: authStatus }))

import LandingPage from './index.vue'

const mountPage = () =>
  mount(LandingPage, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

describe('LandingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authStatus.value = 'unauthenticated'
  })

  it('renders the hero title', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.landing__title').text()).toContain('Перевір свої знання')
  })

  it('renders the НМТ 2026 badge', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.landing__badge').text()).toBe('НМТ 2026')
  })

  it('renders three feature items', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.landing__feature')).toHaveLength(3)
  })

  it('links the primary button to /register', () => {
    const wrapper = mountPage()
    const registerLink = wrapper.find('.landing__btn--primary')
    expect(registerLink.attributes('href')).toBe('/register')
    expect(registerLink.text()).toBe('Зареєструватись')
  })

  it('links the secondary button to /login', () => {
    const wrapper = mountPage()
    const loginLink = wrapper.find('.landing__btn--secondary')
    expect(loginLink.attributes('href')).toBe('/login')
    expect(loginLink.text()).toBe('Увійти')
  })

  it('renders the preview card with one correct option out of four', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.landing__preview-option')).toHaveLength(4)
    expect(wrapper.findAll('.landing__preview-option--correct')).toHaveLength(1)
  })

  it('does not redirect an unauthenticated user', () => {
    mountPage()
    expect(mockNavigateTo).not.toHaveBeenCalled()
  })

  it('redirects an authenticated user to /quiz', () => {
    authStatus.value = 'authenticated'
    mountPage()
    expect(mockNavigateTo).toHaveBeenCalledWith('/quiz')
  })

  it('redirects to /quiz when the user becomes authenticated', async () => {
    mountPage()
    authStatus.value = 'authenticated'
    await nextTick()
    expect(mockNavigateTo).toHaveBeenCalledWith('/quiz')
  })
})
