import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

const mockPush = vi.fn()
const mockReplace = vi.fn()
const mockSignIn = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useAuth', () => ({
  signIn: mockSignIn,
  status: ref('unauthenticated'),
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
    mockSignIn.mockResolvedValue({ error: null })
  })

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
})
