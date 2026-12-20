import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RegisterPage from './index.vue'

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({}))
vi.stubGlobal('navigateTo', vi.fn())

const mountPage = () =>
  mount(RegisterPage, {
    global: {
      stubs: { NuxtLink: { template: '<a><slot /></a>' } },
    },
  })

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders all three form fields', () => {
    const wrapper = mountPage()
    const inputs = wrapper.findAll('input')
    expect(inputs).toHaveLength(3)
  })

  it('renders submit button with correct label', () => {
    const wrapper = mountPage()
    expect(wrapper.find('button[type="submit"]').text()).toBe('Зареєструватись')
  })

  it('shows error when passwords do not match', async () => {
    const wrapper = mountPage()

    await wrapper.get('#email').setValue('test@example.com')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('different456')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.find('[role="alert"]').text()).toBe('Паролі не співпадають')
  })

  it('does not show error block initially', () => {
    const wrapper = mountPage()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('calls $fetch with correct payload on valid submission', async () => {
    const wrapper = mountPage()

    await wrapper.get('#email').setValue('test@example.com')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()

    expect(vi.mocked($fetch)).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST',
      body: { email: 'test@example.com', password: 'password123' },
    })
  })
})
