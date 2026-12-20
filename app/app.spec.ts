import { mount } from '@vue/test-utils'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { reactive } from 'vue'
import App from './app.vue'

interface HeadInput {
  readonly title: () => string | undefined
  readonly titleTemplate: (pageTitle?: string) => string
}

const mockRoute = reactive<{ meta: { title?: string } }>({ meta: {} })
const mockUseHead = vi.fn<(headInput: HeadInput) => void>()
const mockUseSeoMeta = vi.fn()

vi.mock('vue-router', () => ({ useRoute: () => mockRoute }))
vi.stubGlobal('useHead', mockUseHead)
vi.stubGlobal('useSeoMeta', mockUseSeoMeta)

const mountApp = () =>
  mount(App, {
    global: {
      stubs: {
        NuxtLayout: { template: '<div class="layout-stub"><slot /></div>' },
        NuxtPage: { template: '<div class="page-stub" />' },
      },
    },
  })

const getHeadInput = (): HeadInput => {
  const headInput = mockUseHead.mock.calls[0]?.[0]
  if (!headInput) throw new Error('useHead was not called')
  return headInput
}

describe('App', () => {
  beforeEach(() => {
    mockUseHead.mockClear()
    mockRoute.meta = {}
  })

  it('renders the layout wrapper', () => {
    const wrapper = mountApp()
    expect(wrapper.find('.layout-stub').exists()).toBe(true)
  })

  it('renders the current page inside the layout', () => {
    const wrapper = mountApp()
    expect(wrapper.find('.layout-stub .page-stub').exists()).toBe(true)
  })

  it('takes the document title from the route meta', () => {
    mountApp()
    mockRoute.meta = { title: 'Вхід' }
    expect(getHeadInput().title()).toBe('Вхід')
  })

  it('appends the site name to a page title', () => {
    mountApp()
    expect(getHeadInput().titleTemplate('Вхід')).toBe('Вхід · Історія України НМТ')
  })

  it('shows the site name alone when a page has no title', () => {
    mountApp()
    expect(getHeadInput().titleTemplate(undefined)).toBe('Історія України НМТ')
  })

  it('sets the page description', () => {
    mountApp()
    expect(mockUseSeoMeta).toHaveBeenCalledWith(expect.objectContaining({ description: expect.any(String) }))
  })
})
