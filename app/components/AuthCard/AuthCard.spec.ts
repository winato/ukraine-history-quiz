import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import AuthCard from './AuthCard.vue'
import type { AuthCardProps } from './AuthCard.types'

const DEFAULT_PROPS: AuthCardProps = {
  title: 'Вхід до акаунту',
  subtitle: 'Увійдіть, щоб продовжити тренування',
  submitLabel: 'Увійти',
  pendingLabel: 'Входимо…',
  isSubmitting: false,
  footerText: 'Немає акаунту?',
  footerLinkLabel: 'Зареєструватись',
  footerLinkTo: '/register',
}

const mountCard = (propsOverride: Partial<AuthCardProps> = {}) =>
  mount(AuthCard, {
    props: { ...DEFAULT_PROPS, ...propsOverride },
    slots: { default: '<input id="email" />' },
    global: {
      stubs: {
        AppLogo: true,
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

describe('AuthCard', () => {
  it('renders the title, subtitle and the slotted fields inside the form', () => {
    const wrapper = mountCard()
    expect(wrapper.get('h1').text()).toBe('Вхід до акаунту')
    expect(wrapper.get('.auth-card__subtitle').text()).toBe('Увійдіть, щоб продовжити тренування')
    expect(wrapper.find('form #email').exists()).toBe(true)
  })

  it('emits submit when the form is submitted', async () => {
    const wrapper = mountCard()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('shows the submit label, or the pending label and a disabled button while submitting', async () => {
    const wrapper = mountCard()
    expect(wrapper.get('button[type="submit"]').text()).toBe('Увійти')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()

    await wrapper.setProps({ isSubmitting: true })
    expect(wrapper.get('button[type="submit"]').text()).toBe('Входимо…')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('renders the error as an alert only when there is a message', async () => {
    const wrapper = mountCard({ errorMessage: null })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)

    await wrapper.setProps({ errorMessage: 'Невірний email або пароль' })
    expect(wrapper.get('[role="alert"]').text()).toBe('Невірний email або пароль')
  })

  it('links the footer to the other auth page', () => {
    const wrapper = mountCard()
    expect(wrapper.get('.auth-card__footer').text()).toContain('Немає акаунту?')
    expect(wrapper.get('.auth-card__link').attributes('href')).toBe('/register')
    expect(wrapper.get('.auth-card__link').text()).toBe('Зареєструватись')
  })
})
