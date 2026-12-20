import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AuthCard from '~/components/AuthCard/AuthCard.vue'
import FormField from '~/components/FormField/FormField.vue'
import RegisterPage from './index.vue'

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({}))
vi.stubGlobal('navigateTo', vi.fn())
const routeQuery: { callbackUrl?: unknown } = {}
vi.stubGlobal('useRoute', () => ({ query: routeQuery }))

const mountPage = () =>
  mount(RegisterPage, {
    global: {
      components: { AuthCard, FormField },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, AppLogo: true },
    },
  })

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete routeQuery.callbackUrl
    vi.mocked($fetch).mockResolvedValue({})
  })

  const fillAndSubmit = async (wrapper: ReturnType<typeof mountPage>): Promise<void> => {
    await wrapper.get('#email').setValue('test@example.com')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('password123')
    await wrapper.find('form').trigger('submit')
  }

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

  it('posts the registration payload through the API client', async () => {
    const wrapper = mountPage()

    await wrapper.get('#email').setValue('test@example.com')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('password123')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()

    const [requestUrl, requestOptions] = vi.mocked($fetch).mock.calls[0] ?? []
    expect(requestUrl).toBe('/api/auth/register')
    expect(requestOptions).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String(requestOptions?.body))).toEqual({
      email: 'test@example.com',
      password: 'password123',
    })
  })

  it('does not call $fetch when passwords do not match', async () => {
    const wrapper = mountPage()

    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('different456')
    await wrapper.find('form').trigger('submit')

    expect(vi.mocked($fetch)).not.toHaveBeenCalled()
  })

  it('navigates to /login after successful registration', async () => {
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(vi.mocked(navigateTo)).toHaveBeenCalledWith('/login')
  })

  it('shows the error message when registration fails', async () => {
    vi.mocked($fetch).mockRejectedValue(new Error('Користувач вже існує'))
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Користувач вже існує')
    expect(vi.mocked(navigateTo)).not.toHaveBeenCalled()
  })

  it('prefers the server message from the fetch error payload', async () => {
    const fetchError = Object.assign(new Error('[POST] "/api/auth/register": 409 Conflict'), {
      data: { message: 'Email already registered' },
    })
    vi.mocked($fetch).mockRejectedValue(fetchError)
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Email already registered')
  })

  it('shows a fallback error when a non-Error is thrown', async () => {
    vi.mocked($fetch).mockRejectedValue('boom')
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Помилка реєстрації')
  })

  it('disables the submit button and shows pending label while registering', async () => {
    vi.mocked($fetch).mockReturnValue(new Promise(() => undefined))
    const wrapper = mountPage()
    await fillAndSubmit(wrapper)

    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('disabled')).toBeDefined()
    expect(submitButton.text()).toBe('Створюємо акаунт…')
  })

  it('clears a previous error on resubmit', async () => {
    const wrapper = mountPage()

    await wrapper.get('#password').setValue('password123')
    await wrapper.get('#confirmPassword').setValue('different456')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)

    await fillAndSubmit(wrapper)
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('keeps a safe callbackUrl in the login footer link and after registration', async () => {
    routeQuery.callbackUrl = '/quiz/results/abc'
    const expectedLoginLink = `/login?callbackUrl=${encodeURIComponent('/quiz/results/abc')}`
    const wrapper = mountPage()
    expect(wrapper.find('a[href^="/login"]').attributes('href')).toBe(expectedLoginLink)

    await fillAndSubmit(wrapper)
    await flushPromises()
    expect(vi.mocked(navigateTo)).toHaveBeenCalledWith(expectedLoginLink)
  })

  it('drops an unsafe callbackUrl', async () => {
    routeQuery.callbackUrl = '//evil.example'
    const wrapper = mountPage()
    expect(wrapper.find('a[href^="/login"]').attributes('href')).toBe('/login')

    await fillAndSubmit(wrapper)
    await flushPromises()
    expect(vi.mocked(navigateTo)).toHaveBeenCalledWith('/login')
  })
})
