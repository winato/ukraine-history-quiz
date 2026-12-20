import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import AuthCard from '~/components/AuthCard/AuthCard.vue'
import FormField from '~/components/FormField/FormField.vue'
import LoginPage from './index.vue'

const mockNavigateTo = vi.fn()
const mockSignIn = vi.fn()
const routeQuery: { callbackUrl?: unknown } = {}
const mockUseRoute = vi.fn(() => ({ query: routeQuery }))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('navigateTo', mockNavigateTo)
vi.stubGlobal('useRoute', mockUseRoute)
vi.stubGlobal('useAuth', () => ({
  signIn: mockSignIn,
}))

const mountPage = () =>
  mount(LoginPage, {
    global: {
      components: { AuthCard, FormField },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, AppLogo: true },
    },
  })

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseRoute.mockImplementation(() => ({ query: routeQuery }))
    delete routeQuery.callbackUrl
    mockSignIn.mockResolvedValue({ error: null })
  })

  const fillAndSubmit = async (wrapper: ReturnType<typeof mountPage>): Promise<void> => {
    await wrapper.find('input[type="email"]').setValue('test@example.com')
    await wrapper.find('input[type="password"]').setValue('password123')
    await wrapper.find('form').trigger('submit')
  }

  it('renders email and password inputs', () => {
    const wrapper = mountPage()
    expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    expect(wrapper.find('input[type="password"]').exists()).toBe(true)
  })

  it('renders submit button with correct label', () => {
    const wrapper = mountPage()
    expect(wrapper.find('button[type="submit"]').text()).toBe('Увійти')
  })

  it('does not show error block initially', () => {
    const wrapper = mountPage()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('displays error message when sign in returns an error', async () => {
    mockSignIn.mockResolvedValue({ error: 'CredentialsSignin' })
    const wrapper = mountPage()

    await wrapper.find('input[type="email"]').setValue('wrong@example.com')
    await wrapper.find('input[type="password"]').setValue('wrongpass')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('redirects to /dashboard on successful sign in', async () => {
    mockSignIn.mockResolvedValue({ error: null })
    const wrapper = mountPage()

    await wrapper.find('input[type="email"]').setValue('test@example.com')
    await wrapper.find('input[type="password"]').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard')
  })

  it('calls signIn with credentials and redirect disabled', async () => {
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(mockSignIn).toHaveBeenCalledWith('credentials', {
      email: 'test@example.com',
      password: 'password123',
      redirect: false,
    })
  })

  it('shows the invalid-credentials message for CredentialsSignin', async () => {
    mockSignIn.mockResolvedValue({ error: 'CredentialsSignin' })
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Невірний email або пароль')
    expect(mockNavigateTo).not.toHaveBeenCalled()
  })

  it('shows a generic error for other sign-in error codes', async () => {
    mockSignIn.mockResolvedValue({ error: 'Configuration' })
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Не вдалося увійти. Спробуйте ще раз.')
  })

  it('shows a generic error when signIn throws', async () => {
    mockSignIn.mockRejectedValue(new Error('Network down'))
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Не вдалося увійти. Спробуйте ще раз.')
  })

  it('disables the submit button and shows pending label while signing in', async () => {
    mockSignIn.mockReturnValue(new Promise(() => undefined))
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)

    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('disabled')).toBeDefined()
    expect(submitButton.text()).toBe('Входимо…')
  })

  it('re-enables the submit button after a failed attempt', async () => {
    mockSignIn.mockResolvedValue({ error: 'CredentialsSignin' })
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('links the register footer to /register without a callbackUrl', () => {
    const wrapper = mountPage()
    expect(wrapper.find('a[href^="/register"]').attributes('href')).toBe('/register')
  })

  it('keeps a safe callbackUrl in the register footer link', () => {
    routeQuery.callbackUrl = '/quiz/results/abc'
    const wrapper = mountPage()
    expect(wrapper.find('a[href^="/register"]').attributes('href')).toBe(
      `/register?callbackUrl=${encodeURIComponent('/quiz/results/abc')}`,
    )
  })

  it('navigates to a safe callbackUrl after sign in', async () => {
    routeQuery.callbackUrl = '/quiz/results/abc'
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(mockNavigateTo).toHaveBeenCalledWith('/quiz/results/abc')
  })

  it.each(['//evil.example', 'https://evil.example', ['/quiz']])(
    'ignores the unsafe callbackUrl %j after sign in',
    async (callbackUrl: unknown) => {
      routeQuery.callbackUrl = callbackUrl
      const wrapper = mountPage()
      await fillAndSubmit(wrapper)
      await flushPromises()

      expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard')
    },
  )
})
