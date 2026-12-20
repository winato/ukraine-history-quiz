import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'

import LandingPage from './index.vue'

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(LandingPage, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppLogo: true,
      },
    },
  })

describe('LandingPage', () => {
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

  it('offers to try the quiz without registration', () => {
    const wrapper = mountPage()
    const guestLink = wrapper.find('.landing__btn--ghost')
    expect(guestLink.attributes('href')).toBe('/quiz/take')
    expect(guestLink.text()).toBe('Спробувати без реєстрації')
  })

  it('explains what is stored for guests', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.landing__notice').text()).toBe(
      'Без реєстрації ми не збираємо особистих даних; результат зберігається 7 днів.',
    )
  })
})
