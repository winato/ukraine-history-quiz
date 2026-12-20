import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick, ref } from 'vue'

const mockPush = vi.fn()
const mockReplace = vi.fn()
const mockSignIn = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
const authStatus = ref('unauthenticated')

vi.stubGlobal('useAuth', () => ({
  signIn: mockSignIn,
  status: authStatus,
}))

import LoginPage from './index.vue'

const mountPage = () =>
  mount(LoginPage, {
    global: {
      stubs: { NuxtLink: { template: '<a><slot /></a>' } },
    },
  })

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authStatus.value = 'unauthenticated'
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

  it('redirects to /quiz on successful sign in', async () => {
    mockSignIn.mockResolvedValue({ error: null })
    const wrapper = mountPage()

    await wrapper.find('input[type="email"]').setValue('test@example.com')
    await wrapper.find('input[type="password"]').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(mockPush).toHaveBeenCalledWith('/quiz')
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

  it('renders the returned error message text', async () => {
    mockSignIn.mockResolvedValue({ error: 'CredentialsSignin' })
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('CredentialsSignin')
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('shows a generic error when signIn throws', async () => {
    mockSignIn.mockRejectedValue(new Error('Network down'))
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('An unexpected error occurred. Please try again.')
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

  it('redirects an already authenticated user to /quiz', () => {
    authStatus.value = 'authenticated'
    mountPage()
    expect(mockReplace).toHaveBeenCalledWith('/quiz')
  })

  it('redirects to /quiz when the user becomes authenticated', async () => {
    mountPage()
    expect(mockReplace).not.toHaveBeenCalled()

    authStatus.value = 'authenticated'
    await nextTick()
    expect(mockReplace).toHaveBeenCalledWith('/quiz')
  })
})
